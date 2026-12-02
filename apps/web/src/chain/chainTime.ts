/**
 * Chain time: the latest block's timestamp, re-read every 15 seconds and
 * advanced by the local clock in between. Countdowns use it, so they match
 * what the contract checks rather than the device clock.
 */
import { useEffect, useState } from "react";
import type { PublicClient } from "viem";

export const CHAIN_TIME_REFRESH_MS = 15_000;

/** Seconds of chain time at local time `nowMs`, from a block read at `readAtMs`. */
export function chainNowAt(blockTime: number, readAtMs: number, nowMs: number): number {
  return blockTime + Math.max(0, (nowMs - readAtMs) / 1000);
}

export function useChainNow(client: PublicClient | undefined): { now: number | null; stale: boolean } {
  const [base, setBase] = useState<{ block: number; at: number } | null>(null);
  const [stale, setStale] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!client) return;
    let live = true;
    const read = () =>
      client
        .getBlock()
        .then((b) => {
          if (!live) return;
          setBase({ block: Number(b.timestamp), at: Date.now() });
          setStale(false);
        })
        .catch(() => live && setStale(true));
    void read();
    const refresh = setInterval(read, CHAIN_TIME_REFRESH_MS);
    const second = setInterval(() => setTick((t) => t + 1), 1000);
    return () => {
      live = false;
      clearInterval(refresh);
      clearInterval(second);
    };
  }, [client]);

  return { now: base ? chainNowAt(base.block, base.at, Date.now()) : null, stale };
}
