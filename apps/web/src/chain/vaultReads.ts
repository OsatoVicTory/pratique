/**
 * Read-only views of a vault, built from its events and storage. The public
 * RPC answers `eth_getLogs` for at most 10,000 blocks per call, so logs are
 * read in pages from the deployment block.
 */
import { parseEventLogs, type Log, type PublicClient } from "viem";

import { DEPLOY_BLOCK, vaultAbi } from "./generated/contracts";

export const LOG_PAGE_BLOCKS = 10_000n;

/** The [from, to] block ranges covering `from`..`to`, each at most `size` blocks wide. */
export function blockPages(from: bigint, to: bigint, size: bigint = LOG_PAGE_BLOCKS): [bigint, bigint][] {
  const pages: [bigint, bigint][] = [];
  for (let start = from; start <= to; start += size) {
    const end = start + size - 1n;
    pages.push([start, end < to ? end : to]);
  }
  return pages;
}

type LogClient = Pick<PublicClient, "getLogs" | "getBlockNumber">;

/** Every log the vault emitted, oldest first, read three pages at a time. */
export async function vaultLogs(client: LogClient, vault: `0x${string}`): Promise<Log[]> {
  const latest = await client.getBlockNumber();
  const pages = blockPages(DEPLOY_BLOCK, latest);
  const out: Log[][] = [];
  for (let i = 0; i < pages.length; i += 3) {
    const batch = pages.slice(i, i + 3).map(([fromBlock, toBlock]) => client.getLogs({ address: vault, fromBlock, toBlock }));
    out.push(...(await Promise.all(batch)));
  }
  return out.flat();
}

export type DestStatus = "waiting" | "usable" | "cancelled";

export interface Destination {
  address: `0x${string}`;
  label: string;
  activeAt: number;
  cancelled: boolean;
  requestTx: `0x${string}` | null;
}

/** One row per requested address, newest request last; a cancel marks the row. */
export function destinationsFrom(logs: Log[]): Destination[] {
  const rows = new Map<string, Destination>();
  for (const l of parseEventLogs({ abi: vaultAbi, logs })) {
    if (l.eventName === "AddRequested") {
      rows.set(l.args.dest.toLowerCase(), {
        address: l.args.dest,
        label: l.args.label,
        activeAt: Number(l.args.activeAt),
        cancelled: false,
        requestTx: l.transactionHash,
      });
    } else if (l.eventName === "AddCancelled") {
      const row = rows.get(l.args.dest.toLowerCase());
      if (row) row.cancelled = true;
    }
  }
  return [...rows.values()];
}

/** Usability comes from time, because the send check is `now >= activeAt`. */
export function statusOf(d: Pick<Destination, "activeAt" | "cancelled">, chainNow: number): DestStatus {
  if (d.cancelled) return "cancelled";
  return chainNow >= d.activeAt ? "usable" : "waiting";
}
