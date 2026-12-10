import { describe, expect, it } from "vitest";
import { Keypair } from "@solana/web3.js";
import { Buffer } from "buffer";
import { decodeConfig, decodeJuror, decodeVote } from "./accounts.js";

describe("decodeJuror", () => {
  it("reads every field at its documented offset", () => {
    const authority = Keypair.generate().publicKey;
    const buf = Buffer.alloc(8 + 32 + 8 + 2 + 1 + 4 + 8 + 1);
    let o = 8; // discriminator, ignored by the decoder
    authority.toBuffer().copy(buf, o); o += 32;
    buf.writeBigUInt64LE(500n, o); o += 8; // stake
    buf.writeUInt16LE(2, o); o += 2; // activeDisputes
    buf.writeUInt8(1, o); o += 1; // approved
    buf.writeUInt32LE(7, o); o += 4; // votesCast
    buf.writeBigUInt64LE(100n, o); o += 8; // slashedTotal
    buf.writeUInt8(3, o); o += 1; // bump

    const juror = decodeJuror(buf);
    expect(juror.authority.equals(authority)).toBe(true);
    expect(juror.stake).toBe(500n);
    expect(juror.activeDisputes).toBe(2);
    expect(juror.approved).toBe(true);
    expect(juror.votesCast).toBe(7);
    expect(juror.slashedTotal).toBe(100n);
    expect(juror.bump).toBe(3);
  });

  it("decodes approved=false as false, not just falsy", () => {
    const authority = Keypair.generate().publicKey;
    const buf = Buffer.alloc(8 + 32 + 8 + 2 + 1 + 4 + 8 + 1);
    let o = 8;
    authority.toBuffer().copy(buf, o); o += 32;
    buf.writeBigUInt64LE(0n, o); o += 8;
    buf.writeUInt16LE(0, o); o += 2;
    buf.writeUInt8(0, o); o += 1; // approved = false
    expect(decodeJuror(buf).approved).toBe(false);
  });
});

describe("decodeVote", () => {
  const commitment = Buffer.alloc(32, 9);

  it("decodes a revealed 'yes' vote", () => {
    const buf = Buffer.alloc(8 + 32 + 1 + 1 + 1 + 1);
    let o = 8;
    commitment.copy(buf, o); o += 32;
    buf.writeUInt8(1, o); o += 1; // revealed
    buf.writeUInt8(1, o); o += 1; // hasChoice
    buf.writeUInt8(0, o); o += 1; // choice: yes
    buf.writeUInt8(1, o); o += 1; // settled

    const vote = decodeVote(buf);
    expect(vote.commitment.equals(commitment)).toBe(true);
    expect(vote.revealed).toBe(true);
    expect(vote.choice).toBe("yes");
    expect(vote.settled).toBe(true);
  });

  it("decodes a 'no' choice distinctly from 'yes'", () => {
    const buf = Buffer.alloc(8 + 32 + 1 + 1 + 1 + 1);
    let o = 8;
    commitment.copy(buf, o); o += 32;
    buf.writeUInt8(1, o); o += 1;
    buf.writeUInt8(1, o); o += 1;
    buf.writeUInt8(1, o); o += 1; // choice: no
    buf.writeUInt8(0, o); o += 1;
    expect(decodeVote(buf).choice).toBe("no");
  });

  it("decodes an unrevealed vote with no choice byte present", () => {
    // hasChoice=false, so the decoder must not read a choice byte at all -
    // the settled flag sits immediately after hasChoice in that case.
    const buf = Buffer.alloc(8 + 32 + 1 + 1 + 1);
    let o = 8;
    commitment.copy(buf, o); o += 32;
    buf.writeUInt8(0, o); o += 1; // revealed = false
    buf.writeUInt8(0, o); o += 1; // hasChoice = false
    buf.writeUInt8(0, o); o += 1; // settled = false

    const vote = decodeVote(buf);
    expect(vote.revealed).toBe(false);
    expect(vote.choice).toBeNull();
    expect(vote.settled).toBe(false);
  });
});

describe("decodeConfig", () => {
  it("reads every field at its documented offset", () => {
    const admin = Keypair.generate().publicKey;
    const bondMint = Keypair.generate().publicKey;
    const buf = Buffer.alloc(8 + 32 + 32 + 8 + 8 + 8 + 8 + 8 + 8 + 1 + 2 + 8 + 8 + 8 + 1 + 1);
    let o = 8;
    admin.toBuffer().copy(buf, o); o += 32;
    bondMint.toBuffer().copy(buf, o); o += 32;
    buf.writeBigUInt64LE(10n, o); o += 8; // minProposalBond
    buf.writeBigInt64LE(20n, o); o += 8; // challengeWindowSecs
    buf.writeBigInt64LE(30n, o); o += 8; // priceChallengeSecs
    buf.writeBigInt64LE(40n, o); o += 8; // commitSecs
    buf.writeBigInt64LE(50n, o); o += 8; // revealSecs
    buf.writeBigUInt64LE(60n, o); o += 8; // minJurorStake
    buf.writeUInt8(5, o); o += 1; // juryQuorum
    buf.writeUInt16LE(500, o); o += 2; // slashBps
    buf.writeBigInt64LE(70n, o); o += 8; // resolutionTimeoutSecs
    buf.writeBigUInt64LE(3n, o); o += 8; // marketCounter
    buf.writeBigUInt64LE(9100000000n, o); o += 8; // idOffset
    buf.writeUInt8(1, o); o += 1; // allowlistJurors
    buf.writeUInt8(255, o); o += 1; // bump

    const cfg = decodeConfig(buf);
    expect(cfg.admin.equals(admin)).toBe(true);
    expect(cfg.bondMint.equals(bondMint)).toBe(true);
    expect(cfg.minProposalBond).toBe(10n);
    expect(cfg.challengeWindowSecs).toBe(20n);
    expect(cfg.priceChallengeSecs).toBe(30n);
    expect(cfg.commitSecs).toBe(40n);
    expect(cfg.revealSecs).toBe(50n);
    expect(cfg.minJurorStake).toBe(60n);
    expect(cfg.juryQuorum).toBe(5);
    expect(cfg.slashBps).toBe(500);
    expect(cfg.resolutionTimeoutSecs).toBe(70n);
    expect(cfg.marketCounter).toBe(3n);
    expect(cfg.idOffset).toBe(9100000000n);
    expect(cfg.allowlistJurors).toBe(true);
    expect(cfg.bump).toBe(255);
  });
});
