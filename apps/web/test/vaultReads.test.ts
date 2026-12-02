import { describe, expect, it } from "vitest";
import { encodeEventTopics, encodeAbiParameters, type Log } from "viem";

import { vaultAbi } from "../src/chain/generated/contracts";
import { blockPages, destinationsFrom, statusOf } from "../src/chain/vaultReads";

const A = "0x781227E1eC34D0F0D853c112A7E91Bbf323FB2A7" as const;

function log(name: "AddRequested" | "AddCancelled"): Log {
  const abi = vaultAbi.find((x) => x.type === "event" && x.name === name)!;
  const topics = encodeEventTopics({ abi: [abi], eventName: name, args: { dest: A } } as never) as `0x${string}`[];
  const data = name === "AddRequested" ? encodeAbiParameters([{ type: "string" }, { type: "uint64" }], ["My exchange", 1000n]) : "0x";
  return { address: "0x0000000000000000000000000000000000000001", topics: topics as never, data, blockNumber: 1n, transactionHash: "0xab", logIndex: 0, blockHash: "0x00", transactionIndex: 0, removed: false } as Log;
}

describe("vault reads", () => {
  it("pages block ranges to the RPC's 10,000-block limit", () => {
    expect(blockPages(1n, 25_000n)).toEqual([[1n, 10_000n], [10_001n, 20_000n], [20_001n, 25_000n]]);
    expect(blockPages(5n, 5n)).toEqual([[5n, 5n]]);
  });
  it("builds one row per address and marks cancels", () => {
    const rows = destinationsFrom([log("AddRequested")]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: "My exchange", activeAt: 1000, cancelled: false });
    expect(destinationsFrom([log("AddRequested"), log("AddCancelled")])[0].cancelled).toBe(true);
  });
  it("derives usability from time, not from a stored flag", () => {
    expect(statusOf({ activeAt: 1000, cancelled: false }, 999)).toBe("waiting");
    expect(statusOf({ activeAt: 1000, cancelled: false }, 1000)).toBe("usable");
    expect(statusOf({ activeAt: 1000, cancelled: true }, 5000)).toBe("cancelled");
  });
});
