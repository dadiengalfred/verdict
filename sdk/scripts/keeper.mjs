#!/usr/bin/env node
/**
 * Devnet keeper: drives the two permissionless follow-up instructions that
 * nothing else calls automatically.
 *
 *   - finalizePrice()   for any market in `priceProposed` whose challenge
 *                        window (`phaseDeadline`) has closed.
 *   - escalateStale()    for any `price`-kind market still `created`, with
 *                        no evidence submitted, past `endTs + maxDelaySecs`.
 *
 * Both are "anyone can call this" instructions - the program doesn't need
 * this script's signer to be the admin, the market creator, or anyone in
 * particular. It just pays the (tiny) devnet tx fee. It does NOT submit
 * price evidence (needs a live Pyth PriceUpdateV2 account posted by
 * someone else first) or drive the optimistic/jury path (needs a bonded
 * proposer, a human judgment call, or staked jurors) - those need real
 * participants, not a bot.
 *
 * Usage:
 *   node scripts/keeper.mjs                          # one pass, exits
 *   node scripts/keeper.mjs --watch 60               # loop every 60s
 *   node scripts/keeper.mjs --keypair ~/my-key.json
 *   node scripts/keeper.mjs --rpc https://api.devnet.solana.com
 *   node scripts/keeper.mjs --dry-run                # log actions, send nothing
 *
 * Needs `npm run build` to have produced ../dist first, and a keypair
 * file (Solana CLI JSON array format) with a little devnet SOL for fees -
 * defaults to ~/.config/solana/id.json, same as Anchor.toml's [provider].
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { Connection, Keypair } from "@solana/web3.js";
import { Verdict } from "../dist/index.js";

function parseArgs(argv) {
  const args = { rpc: "https://api.devnet.solana.com", keypair: path.join(homedir(), ".config/solana/id.json"), watch: 0, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    switch (argv[i]) {
      case "--rpc": args.rpc = argv[++i]; break;
      case "--keypair": args.keypair = argv[++i]; break;
      case "--watch": args.watch = Number(argv[++i]); break;
      case "--dry-run": args.dryRun = true; break;
      default:
        console.error(`Unknown argument: ${argv[i]}`);
        process.exit(1);
    }
  }
  return args;
}

function loadKeypair(keypairPath) {
  const raw = JSON.parse(readFileSync(keypairPath, "utf8"));
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

async function runOnce(verdict, { dryRun }) {
  const nowSecs = Math.floor(Date.now() / 1000);
  const markets = await verdict.listMarkets();
  let finalized = 0;
  let escalated = 0;
  let skipped = 0;

  for (const m of markets) {
    const id = m.marketId.toString();

    if (m.status === "priceProposed" && BigInt(nowSecs) >= m.phaseDeadline) {
      console.log(`[finalizePrice] market #${id}: challenge window closed, finalizing`);
      if (!dryRun) {
        try {
          const sig = await verdict.finalizePrice(m.marketId);
          console.log(`  -> ${sig}`);
          finalized++;
        } catch (e) {
          console.error(`  ! failed: ${e instanceof Error ? e.message : e}`);
        }
      } else {
        finalized++;
      }
      continue;
    }

    if (
      m.status === "created" &&
      m.kind === "price" &&
      !m.escalated &&
      m.evidencePublishTime === 0n &&
      BigInt(nowSecs) > m.endTs + m.maxDelaySecs
    ) {
      console.log(`[escalateStale] market #${id}: no evidence submitted, past max_delay_secs, escalating`);
      if (!dryRun) {
        try {
          const sig = await verdict.escalateStale(m.marketId);
          console.log(`  -> ${sig}`);
          escalated++;
        } catch (e) {
          console.error(`  ! failed: ${e instanceof Error ? e.message : e}`);
        }
      } else {
        escalated++;
      }
      continue;
    }

    skipped++;
  }

  console.log(
    `[keeper] pass done: ${finalized} finalized, ${escalated} escalated, ${skipped} left alone (not due, or need a human/evidence)`,
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const keypair = loadKeypair(args.keypair);
  const connection = new Connection(args.rpc, "confirmed");
  const wallet = {
    publicKey: keypair.publicKey,
    async signTransaction(tx) {
      tx.sign(keypair);
      return tx;
    },
  };
  const verdict = new Verdict(connection, wallet);

  console.log(`[keeper] wallet ${keypair.publicKey.toBase58()} on ${args.rpc}${args.dryRun ? " (dry run)" : ""}`);

  if (args.watch > 0) {
    console.log(`[keeper] watching every ${args.watch}s - Ctrl+C to stop`);
    for (;;) {
      await runOnce(verdict, args).catch((e) => console.error("[keeper] pass error:", e));
      await new Promise((r) => setTimeout(r, args.watch * 1000));
    }
  } else {
    await runOnce(verdict, args);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
