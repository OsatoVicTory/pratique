import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { addText, largeText, raiseText } from "../src/wallet/intentText";

const v = JSON.parse(readFileSync(new URL("../../contracts/test/vectors/texts.json", import.meta.url), "utf8")) as Record<
  "add" | "large" | "raise",
  Record<string, string>[]
>;

describe("signed intents", () => {
  for (const x of v.add) {
    it(`add matches ${x.text.slice(0, 36)}…`, () => {
      expect(addText({ chainId: BigInt(x.chainId), vault: x.vault, dest: x.dest, nonce: BigInt(x.nonce), expiry: BigInt(x.expiry) })).toBe(x.text);
    });
  }
  for (const x of v.large) {
    it(`big send matches ${x.text.slice(0, 36)}…`, () => {
      expect(
        largeText({ chainId: BigInt(x.chainId), vault: x.vault, dest: x.dest, token: x.token, amount: BigInt(x.amount), nonce: BigInt(x.nonce), expiry: BigInt(x.expiry) }),
      ).toBe(x.text);
    });
  }
  for (const x of v.raise) {
    it(`raise matches ${x.text.slice(0, 36)}…`, () => {
      expect(raiseText({ chainId: BigInt(x.chainId), vault: x.vault, token: x.token, limit: BigInt(x.limit), nonce: BigInt(x.nonce), expiry: BigInt(x.expiry) })).toBe(x.text);
    });
  }
  it("refuses malformed addresses and negative numbers", () => {
    expect(() => addText({ chainId: 9800n, vault: "0x12", dest: v.add[0].dest, nonce: 1n, expiry: 1n })).toThrow(/address/);
    expect(() => addText({ chainId: 9800n, vault: v.add[0].vault, dest: v.add[0].dest, nonce: -1n, expiry: 1n })).toThrow(/negative/);
  });
});
