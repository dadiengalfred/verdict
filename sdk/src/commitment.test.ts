import { describe, expect, it } from "vitest";
import { Keypair } from "@solana/web3.js";
import { Buffer } from "buffer";
import { computeCommitment, generateSalt } from "./commitment.js";

describe("generateSalt", () => {
  it("returns 32 random bytes, different each call", () => {
    const a = generateSalt();
    const b = generateSalt();
    expect(a).toHaveLength(32);
    expect(a.equals(b)).toBe(false);
  });
});

describe("computeCommitment", () => {
  const juror = Keypair.generate().publicKey;
  const salt = Buffer.alloc(32, 1);

  it("rejects a salt that isn't exactly 32 bytes", () => {
    expect(() => computeCommitment(1n, "yes", Buffer.alloc(31), juror)).toThrow(/32 bytes/);
  });

  it("is deterministic for identical inputs", () => {
    const a = computeCommitment(1n, "yes", salt, juror);
    const b = computeCommitment(1n, "yes", salt, juror);
    expect(a.equals(b)).toBe(true);
  });

  it("produces a 32-byte sha256 digest", () => {
    expect(computeCommitment(1n, "yes", salt, juror)).toHaveLength(32);
  });

  it("differs when the choice differs (yes vs no)", () => {
    const yes = computeCommitment(1n, "yes", salt, juror);
    const no = computeCommitment(1n, "no", salt, juror);
    expect(yes.equals(no)).toBe(false);
  });

  it("differs when the market id differs", () => {
    const a = computeCommitment(1n, "yes", salt, juror);
    const b = computeCommitment(2n, "yes", salt, juror);
    expect(a.equals(b)).toBe(false);
  });

  it("differs when the salt differs", () => {
    const a = computeCommitment(1n, "yes", salt, juror);
    const b = computeCommitment(1n, "yes", Buffer.alloc(32, 2), juror);
    expect(a.equals(b)).toBe(false);
  });

  it("differs when the juror differs", () => {
    const other = Keypair.generate().publicKey;
    const a = computeCommitment(1n, "yes", salt, juror);
    const b = computeCommitment(1n, "yes", salt, other);
    expect(a.equals(b)).toBe(false);
  });
});
