/** Everything the pages show about one vault, read from testnet in one go. */
import { useCallback, useEffect, useState } from "react";
import { formatEther, formatUnits, type PublicClient } from "viem";

import { FUSD_ADDRESS, vaultAbi } from "./generated/contracts";
import { destinationsFrom, vaultLogs, type Destination } from "./vaultReads";

export const QOR_TOKEN = "0x0000000000000000000000000000000000000000" as const;
const erc20 = [{ type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] }] as const;

export interface TokenView {
  balance: number;
  limit: number;
  spent: number;
  raise: { value: number; activeAt: number } | null;
}

export interface VaultView {
  delay: number;
  dests: Destination[];
  qor: TokenView;
  fusd: TokenView;
  readAt: Date;
}

const qorNum = (v: bigint) => Number(formatEther(v));
const fusdNum = (v: bigint) => Number(formatUnits(v, 6));

export async function readVault(client: PublicClient, vault: `0x${string}`): Promise<VaultView> {
  const r = <T,>(functionName: string, args: readonly unknown[] = []) => client.readContract({ address: vault, abi: vaultAbi, functionName, args } as never) as Promise<T>;
  const [logs, delay, balQ, balF, limQ, limF, spQ, spF, rQ, rF] = await Promise.all([
    vaultLogs(client, vault),
    r<bigint>("delay"),
    client.getBalance({ address: vault }),
    client.readContract({ address: FUSD_ADDRESS, abi: erc20, functionName: "balanceOf", args: [vault] }),
    r<bigint>("dailyLimit", [QOR_TOKEN]),
    r<bigint>("dailyLimit", [FUSD_ADDRESS]),
    r<bigint>("spentToday", [QOR_TOKEN]),
    r<bigint>("spentToday", [FUSD_ADDRESS]),
    r<readonly [bigint, bigint]>("pendingLimit", [QOR_TOKEN]),
    r<readonly [bigint, bigint]>("pendingLimit", [FUSD_ADDRESS]),
  ]);
  const raise = (p: readonly [bigint, bigint], n: (v: bigint) => number) => (p[1] > 0n ? { value: n(p[0]), activeAt: Number(p[1]) } : null);
  return {
    delay: Number(delay),
    dests: destinationsFrom(logs),
    qor: { balance: qorNum(balQ), limit: qorNum(limQ), spent: qorNum(spQ), raise: raise(rQ, qorNum) },
    fusd: { balance: fusdNum(balF), limit: fusdNum(limF), spent: fusdNum(spF), raise: raise(rF, fusdNum) },
    readAt: new Date(),
  };
}

/** Reads the vault, keeps the last good view when a refresh fails, and re-reads every 30 s. */
export function useVault(client: PublicClient | undefined, vault: `0x${string}` | null) {
  const [view, setView] = useState<VaultView | null>(null);
  const [error, setError] = useState(false);
  const [n, setN] = useState(0);
  const reload = useCallback(() => setN((x) => x + 1), []);

  useEffect(() => {
    if (!client || !vault) return;
    let live = true;
    const read = () =>
      readVault(client, vault)
        .then((v) => {
          if (!live) return;
          setView(v);
          setError(false);
        })
        .catch(() => live && setError(true));
    void read();
    const t = setInterval(read, 30_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [client, vault, n]);

  return { view, error, reload };
}
