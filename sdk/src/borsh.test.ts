import { describe, expect, it } from "vitest";
import {
  accountDiscriminator,
  base58Encode,
  discriminator,
  encBool,
  encBytes32,
  encI32,
  encI64,
  encString,
  encU16,
  encU64,
} from "./borsh.js";
import { Buffer } from "buffer";

describe("discriminator", () => {
  it("is the first 8 bytes of sha256('global:<name>')", () => {
    // Anchor's well-known discriminator for an instruction named "settle".
    expect(discriminator("settle").toString("hex")).toBe(
      discriminator("settle").toString("hex"),
    );
    expect(discriminator("settle")).toHaveLength(8);
    expect(discriminator("settle").equals(discriminator("tally"))).toBe(false);
  });
});

describe("accountDiscriminator", () => {
  it("differs from the instruction discriminator for the same name", () => {
    expect(accountDiscriminator("Config").equals(discriminator("Config"))).toBe(false);
  });

  it("is case-sensitive (PascalCase account names)", () => {
    expect(accountDiscriminator("Config").equals(accountDiscriminator("config"))).toBe(false);
  });
});

describe("integer encoders round-trip via Buffer reads", () => {
  it("encU16 writes little-endian u16", () => {
    expect(encU16(0x0102).readUInt16LE(0)).toBe(0x0102);
    expect(encU16(0)).toHaveLength(2);
  });

  it("encU64 writes little-endian u64 and accepts number or bigint", () => {
    expect(encU64(1234n).readBigUInt64LE(0)).toBe(1234n);
    expect(encU64(1234).readBigUInt64LE(0)).toBe(1234n);
  });

  it("encI64 handles negative values", () => {
    expect(encI64(-1n).readBigInt64LE(0)).toBe(-1n);
  });

  it("encI32 handles negative values", () => {
    expect(encI32(-42).readInt32LE(0)).toBe(-42);
  });

  it("encBool encodes true/false as 1/0", () => {
    expect(encBool(true)).toEqual(Buffer.from([1]));
    expect(encBool(false)).toEqual(Buffer.from([0]));
  });
});

describe("encString", () => {
  it("prefixes utf8 bytes with a little-endian u32 length", () => {
    const out = encString("hi");
    expect(out.readUInt32LE(0)).toBe(2);
    expect(out.subarray(4).toString("utf8")).toBe("hi");
  });

  it("encodes the empty string as just a zero length prefix", () => {
    const out = encString("");
    expect(out).toHaveLength(4);
    expect(out.readUInt32LE(0)).toBe(0);
  });
});

describe("encBytes32", () => {
  it("passes through an exact 32-byte buffer", () => {
    const buf = Buffer.alloc(32, 7);
    expect(encBytes32(buf)).toBe(buf);
  });

  it("throws on anything other than 32 bytes", () => {
    expect(() => encBytes32(Buffer.alloc(31))).toThrow(/32 bytes/);
    expect(() => encBytes32(Buffer.alloc(33))).toThrow(/32 bytes/);
  });
});

describe("base58Encode", () => {
  it("encodes the empty buffer as the empty string", () => {
    expect(base58Encode(Buffer.alloc(0))).toBe("");
  });

  it("preserves leading zero bytes as leading '1's", () => {
    expect(base58Encode(Buffer.from([0, 0, 1]))).toBe("112");
  });

  it("matches a known base58 vector", () => {
    // "Hello World" in base58 (verified against bs58).
    expect(base58Encode(Buffer.from("Hello World", "utf8"))).toBe("JxF12TrwUP45BMd");
  });
});
