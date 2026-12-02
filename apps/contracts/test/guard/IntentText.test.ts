import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { network } from "hardhat";
import { getAddress } from "viem";

const v = JSON.parse(readFileSync(new URL("../vectors/texts.json", import.meta.url), "utf8")) as Record<
  "add" | "large" | "raise",
  Record<string, string>[]
>;
const a = (x: string) => getAddress(x.toLowerCase());

describe("IntentText", async () => {
  const { viem } = await network.create();
  const h = await viem.deployContract("GuardHarness");

  for (const x of v.add) {
    it(`builds ${x.text.slice(0, 40)}…`, async () => {
      assert.equal(await h.read.addText([BigInt(x.chainId), a(x.vault), a(x.dest), BigInt(x.nonce), BigInt(x.expiry)]), x.text);
    });
  }
  for (const x of v.large) {
    it(`builds ${x.text.slice(0, 40)}…`, async () => {
      assert.equal(
        await h.read.largeText([BigInt(x.chainId), a(x.vault), a(x.dest), a(x.token), BigInt(x.amount), BigInt(x.nonce), BigInt(x.expiry)]),
        x.text,
      );
    });
  }
  for (const x of v.raise) {
    it(`builds ${x.text.slice(0, 40)}…`, async () => {
      assert.equal(await h.read.raiseText([BigInt(x.chainId), a(x.vault), a(x.token), BigInt(x.limit), BigInt(x.nonce), BigInt(x.expiry)]), x.text);
    });
  }
});
