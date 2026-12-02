import { describe, expect, it } from "vitest";

import { knownAddresses, rememberAddress } from "../src/features/lookalike/history";
import { isLookalike, lookalikesOf } from "../src/features/lookalike/match";

// The testnet run's "exchange" and the look-alike computed from it.
const EXCHANGE = "0x781227E1eC34D0F0D853c112A7E91Bbf323FB2A7";
const LOOKALIKE = "0x78199e5853aB47674fca38891E508226a9A6B2a7";

describe("look-alike rule (first 3 and last 4 hex characters)", () => {
  it("flags the same ends with a different middle, in any letter case", () => {
    expect(isLookalike(LOOKALIKE, EXCHANGE)).toBe(true);
    expect(isLookalike(LOOKALIKE.toLowerCase(), EXCHANGE.toUpperCase().replace("0X", "0x"))).toBe(true);
  });
  it("doesn't flag the identical address or unrelated ones", () => {
    expect(isLookalike(EXCHANGE.toLowerCase(), EXCHANGE)).toBe(false);
    expect(isLookalike("0x0000000000000000000000000000000000000001", EXCHANGE)).toBe(false);
    expect(isLookalike("0x781000000000000000000000000000000000b2a8", EXCHANGE)).toBe(false);
  });
  it("lists every known address imitated", () => {
    expect(lookalikesOf(LOOKALIKE, [EXCHANGE, "0x0000000000000000000000000000000000000002"])).toEqual([EXCHANGE]);
  });
});

describe("address history", () => {
  function memory() {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  }
  it("remembers addresses once, newest first", () => {
    const s = memory();
    rememberAddress(EXCHANGE, s);
    rememberAddress(LOOKALIKE, s);
    rememberAddress(EXCHANGE.toLowerCase(), s);
    expect(knownAddresses(s)).toEqual([EXCHANGE.toLowerCase(), LOOKALIKE]);
  });
  it("survives missing or corrupted storage", () => {
    expect(knownAddresses(undefined)).toEqual([]);
    expect(knownAddresses({ getItem: () => "not json" })).toEqual([]);
    expect(() => rememberAddress(EXCHANGE, { getItem: () => null, setItem: () => { throw new Error("blocked"); } })).not.toThrow();
  });
});
