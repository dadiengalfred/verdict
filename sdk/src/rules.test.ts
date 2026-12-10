import { describe, expect, it } from "vitest";
import { canonicalRulesJson, rulesHash, rulesHashHex, type PriceRules } from "./rules.js";

const base: PriceRules = {
  version: 1,
  question: "Will SOL close above $300?",
  kind: "price",
  feed_id: "ef0d8b6f...",
  comparator: "gt",
  threshold: "300",
  observation: "close",
  end_ts: 1234567890,
  max_delay_secs: 60,
  max_conf_bps: 100,
  fallback: "escalate",
};

describe("canonicalRulesJson", () => {
  it("sorts object keys regardless of insertion order", () => {
    const shuffled: PriceRules = {
      fallback: base.fallback,
      max_conf_bps: base.max_conf_bps,
      max_delay_secs: base.max_delay_secs,
      end_ts: base.end_ts,
      observation: base.observation,
      threshold: base.threshold,
      comparator: base.comparator,
      kind: base.kind,
      question: base.question,
      version: base.version,
      feed_id: base.feed_id,
    };
    expect(canonicalRulesJson(shuffled)).toBe(canonicalRulesJson(base));
  });

  it("produces compact JSON with no extra whitespace", () => {
    expect(canonicalRulesJson(base)).not.toMatch(/[\n\t]| {2}/);
  });
});

describe("rulesHash / rulesHashHex", () => {
  it("is deterministic for the same rules object", () => {
    expect(rulesHashHex(base)).toBe(rulesHashHex({ ...base }));
  });

  it("changes if any field changes", () => {
    expect(rulesHashHex(base)).not.toBe(rulesHashHex({ ...base, threshold: "301" }));
  });

  it("rulesHash returns the raw 32-byte digest backing rulesHashHex", () => {
    const digest = rulesHash(base);
    expect(digest).toHaveLength(32);
    expect(digest.toString("hex")).toBe(rulesHashHex(base));
  });
});
