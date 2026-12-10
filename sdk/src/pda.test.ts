import { describe, expect, it } from "vitest";
import { Keypair, PublicKey } from "@solana/web3.js";
import { pda } from "./pda.js";
import { PM_AMM_PROGRAM_ID } from "./constants.js";

const programId = Keypair.generate().publicKey;

describe("pda.resolver / pda.vmarket", () => {
  it("is deterministic for the same market id", () => {
    const [a] = pda.resolver(1n, programId);
    const [b] = pda.resolver(1n, programId);
    expect(a.equals(b)).toBe(true);
  });

  it("differs between market ids", () => {
    const [a] = pda.resolver(1n, programId);
    const [b] = pda.resolver(2n, programId);
    expect(a.equals(b)).toBe(false);
  });

  it("resolver and vmarket addresses differ (distinct seed prefixes)", () => {
    const [resolver] = pda.resolver(1n, programId);
    const [vmarket] = pda.vmarket(1n, programId);
    expect(resolver.equals(vmarket)).toBe(false);
  });

  it("returns a valid PublicKey with a bump in range", () => {
    const [addr, bump] = pda.resolver(1n, programId);
    expect(addr).toBeInstanceOf(PublicKey);
    expect(bump).toBeGreaterThanOrEqual(0);
    expect(bump).toBeLessThanOrEqual(255);
  });
});

describe("pda.config / bondsAuthority / stakesAuthority", () => {
  it("are all distinct single-seed PDAs under the same program", () => {
    const [config] = pda.config(programId);
    const [bonds] = pda.bondsAuthority(programId);
    const [stakes] = pda.stakesAuthority(programId);
    expect(new Set([config.toBase58(), bonds.toBase58(), stakes.toBase58()]).size).toBe(3);
  });
});

describe("pda.juror / pda.vote", () => {
  it("juror PDA depends on the authority pubkey", () => {
    const a = Keypair.generate().publicKey;
    const b = Keypair.generate().publicKey;
    const [pdaA] = pda.juror(a, programId);
    const [pdaB] = pda.juror(b, programId);
    expect(pdaA.equals(pdaB)).toBe(false);
  });

  it("vote PDA depends on both vmarket and juror", () => {
    const [vmarket] = pda.vmarket(1n, programId);
    const [jurorA] = pda.juror(Keypair.generate().publicKey, programId);
    const [jurorB] = pda.juror(Keypair.generate().publicKey, programId);
    const [voteA] = pda.vote(vmarket, jurorA, programId);
    const [voteB] = pda.vote(vmarket, jurorB, programId);
    expect(voteA.equals(voteB)).toBe(false);
  });
});

describe("pda.associatedTokenAccount", () => {
  it("is deterministic for the same owner/mint pair", () => {
    const owner = Keypair.generate().publicKey;
    const mint = Keypair.generate().publicKey;
    expect(pda.associatedTokenAccount(owner, mint).equals(pda.associatedTokenAccount(owner, mint))).toBe(
      true,
    );
  });

  it("differs for different mints with the same owner", () => {
    const owner = Keypair.generate().publicKey;
    const a = pda.associatedTokenAccount(owner, Keypair.generate().publicKey);
    const b = pda.associatedTokenAccount(owner, Keypair.generate().publicKey);
    expect(a.equals(b)).toBe(false);
  });
});

describe("pm-AMM PDAs (pmMarket/yesMint/noMint/vault/poolYes/poolNo/lpPosition)", () => {
  it("default to PM_AMM_PROGRAM_ID when no override is given", () => {
    const [withDefault] = pda.pmMarket(1n);
    const [explicit] = pda.pmMarket(1n, PM_AMM_PROGRAM_ID);
    expect(withDefault.equals(explicit)).toBe(true);
  });

  it("derives distinct addresses for yes/no mints and the vault off the same pmMarket", () => {
    const pmProgram = Keypair.generate().publicKey;
    const [pmMarket] = pda.pmMarket(1n, pmProgram);
    const [yes] = pda.yesMint(pmMarket, pmProgram);
    const [no] = pda.noMint(pmMarket, pmProgram);
    const [vault] = pda.vault(pmMarket, pmProgram);
    const [poolYes] = pda.poolYes(pmMarket, pmProgram);
    const [poolNo] = pda.poolNo(pmMarket, pmProgram);
    const addrs = [yes, no, vault, poolYes, poolNo].map((a) => a.toBase58());
    expect(new Set(addrs).size).toBe(addrs.length);
  });

  it("lpPosition depends on both the market and the owner", () => {
    const pmProgram = Keypair.generate().publicKey;
    const [pmMarket] = pda.pmMarket(1n, pmProgram);
    const ownerA = Keypair.generate().publicKey;
    const ownerB = Keypair.generate().publicKey;
    const [lpA] = pda.lpPosition(pmMarket, ownerA, pmProgram);
    const [lpB] = pda.lpPosition(pmMarket, ownerB, pmProgram);
    expect(lpA.equals(lpB)).toBe(false);
  });
});

describe("pda.metadata", () => {
  it("is deterministic for the same mint", () => {
    const mint = Keypair.generate().publicKey;
    const [a] = pda.metadata(mint);
    const [b] = pda.metadata(mint);
    expect(a.equals(b)).toBe(true);
  });
});
