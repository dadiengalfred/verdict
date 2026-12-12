import { Connection, Keypair, type Transaction } from "@solana/web3.js";
import { Verdict, type VerdictWallet } from "@verdict-protocol/sdk";
import { DEVNET_RPC_ENDPOINT } from "./solana";

/**
 * Drives the two permissionless follow-up instructions nothing else calls
 * automatically - see sdk/scripts/keeper.mjs for the original manual CLI
 * version this mirrors. This one is meant to run unattended from
 * app/api/keeper/route.ts on a Vercel Cron schedule.
 *
 * Does NOT submit price evidence (needs a live Pyth price update posted by
 * someone else first) or drive the optimistic/jury path (needs a bonded
 * proposer or staked jurors) - those need a real participant, not a bot.
 */

export interface KeeperAction {
  marketId: string;
  action: "finalizePrice" | "escalateStale";
  signature?: string;
  error?: string;
}

export interface KeeperSummary {
  wallet: string;
  finalized: number;
  escalated: number;
  skipped: number;
  actions: KeeperAction[];
}

function loadKeeperWallet(): { keypair: Keypair; wallet: VerdictWallet } {
  const raw = process.env.KEEPER_SECRET_KEY;
  if (!raw) throw new Error("KEEPER_SECRET_KEY is not set");
  const keypair = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
  const wallet: VerdictWallet = {
    publicKey: keypair.publicKey,
    async signTransaction<T extends Transaction>(tx: T): Promise<T> {
      tx.sign(keypair);
      return tx;
    },
  };
  return { keypair, wallet };
}

export async function runKeeperPass(): Promise<KeeperSummary> {
  const { keypair, wallet } = loadKeeperWallet();
  const connection = new Connection(DEVNET_RPC_ENDPOINT, "confirmed");
  const verdict = new Verdict(connection, wallet);

  const nowSecs = BigInt(Math.floor(Date.now() / 1000));
  const markets = await verdict.listMarkets();
  const actions: KeeperAction[] = [];
  let finalized = 0;
  let escalated = 0;
  let skipped = 0;

  for (const m of markets) {
    const marketId = m.marketId.toString();

    if (m.status === "priceProposed" && nowSecs >= m.phaseDeadline) {
      try {
        const signature = await verdict.finalizePrice(m.marketId);
        actions.push({ marketId, action: "finalizePrice", signature });
        finalized++;
      } catch (e) {
        actions.push({
          marketId,
          action: "finalizePrice",
          error: e instanceof Error ? e.message : String(e),
        });
      }
      continue;
    }

    if (
      m.status === "created" &&
      m.kind === "price" &&
      !m.escalated &&
      m.evidencePublishTime === 0n &&
      nowSecs > m.endTs + m.maxDelaySecs
    ) {
      try {
        const signature = await verdict.escalateStale(m.marketId);
        actions.push({ marketId, action: "escalateStale", signature });
        escalated++;
      } catch (e) {
        actions.push({
          marketId,
          action: "escalateStale",
          error: e instanceof Error ? e.message : String(e),
        });
      }
      continue;
    }

    skipped++;
  }

  return { wallet: keypair.publicKey.toBase58(), finalized, escalated, skipped, actions };
}
