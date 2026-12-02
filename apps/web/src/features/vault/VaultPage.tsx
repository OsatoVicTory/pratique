import { useEffect, useState } from "react";
import { formatEther, formatUnits, type Address } from "viem";
import { useAccount, usePublicClient } from "wagmi";

import { useSession, useWrite } from "../../app/Layout";
import { FUSD_ADDRESS, vaultAbi } from "../../chain/generated/contracts";
import { AddressFull } from "../../ui/AddressFull";
import { Notice } from "../../ui/Notice";
import { currentKeyHash } from "../../wallet/keyStatus";
import { CreateVault } from "./CreateVault";

const QOR: Address = "0x0000000000000000000000000000000000000000";
const erc20 = [{ type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] }] as const;

interface View {
  qor: bigint;
  fusd: bigint;
  limitQor: bigint;
  limitFusd: bigint;
  delay: bigint;
  pinned: `0x${string}`;
  current: `0x${string}` | null;
  pendingKey: readonly [`0x${string}`, bigint];
}

export function VaultPage() {
  const { vault, run, busy } = useSession();
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const write = useWrite();
  const [v, setV] = useState<View | null>(null);

  useEffect(() => {
    if (!publicClient || !vault || !address) return;
    const r = (functionName: string, args: readonly unknown[] = []) =>
      publicClient.readContract({ address: vault, abi: vaultAbi, functionName, args } as never) as Promise<never>;
    Promise.all([
      publicClient.getBalance({ address: vault }),
      publicClient.readContract({ address: FUSD_ADDRESS, abi: erc20, functionName: "balanceOf", args: [vault] }),
      r("dailyLimit", [QOR]),
      r("dailyLimit", [FUSD_ADDRESS]),
      r("delay"),
      r("ownerKeyHash"),
      currentKeyHash(publicClient, address),
      r("pendingKey"),
    ]).then(([qor, fusd, limitQor, limitFusd, delay, pinned, current, pendingKey]) =>
      setV({ qor, fusd, limitQor, limitFusd, delay: BigInt(delay), pinned, current, pendingKey }),
    );
  }, [publicClient, vault, address]);

  if (!address) return <Notice>Connect QoreX to see your vault.</Notice>;
  if (!vault) return <CreateVault />;
  if (!v) return <p className="muted">Loading your vault…</p>;
  const rotated = v.current !== null && v.current !== v.pinned;
  const pendingAt = v.pendingKey[1];
  return (
    <section>
      <h1>Your vault</h1>
      <div className="card">
        <p>
          Address <AddressFull address={vault} />
        </p>
        <p className="muted">Deposit by sending QOR, or transferring fUSD, to this address.</p>
        <table>
          <tbody>
            <tr><td>QOR</td><td>{formatEther(v.qor)}</td><td>daily limit {formatEther(v.limitQor)}</td></tr>
            <tr><td>fUSD</td><td>{formatUnits(v.fusd, 6)}</td><td>daily limit {formatUnits(v.limitFusd, 6)}</td></tr>
          </tbody>
        </table>
        <p className="muted">Waiting period: {(Number(v.delay) / 60).toFixed(0)} minutes.</p>
      </div>
      <div className="card">
        <h2>Post-quantum key</h2>
        <p>
          Pinned key hash <code className="address">{v.pinned}</code>
        </p>
        {rotated ? (
          <>
            <Notice kind="error">
              Your post-quantum key changed since this vault was set up. Re-pin it; the new key works after the waiting period.
            </Notice>
            {pendingAt > 0n ? (
              <div className="row">
                <span className="muted">Re-pin takes effect at {new Date(Number(pendingAt) * 1000).toLocaleString()}.</span>
                <button disabled={busy} onClick={() => void run(async () => `Re-pinned (transaction ${await write(vault, vaultAbi, "applyRepin", [])}).`)}>
                  Apply re-pin
                </button>
                <button className="secondary" disabled={busy} onClick={() => void run(async () => `Re-pin cancelled (transaction ${await write(vault, vaultAbi, "cancelRepin", [])}).`)}>
                  Cancel re-pin
                </button>
              </div>
            ) : (
              <button disabled={busy} onClick={() => void run(async () => `Re-pin requested (transaction ${await write(vault, vaultAbi, "requestRepin", [])}).`)}>
                Re-pin to my new key
              </button>
            )}
          </>
        ) : (
          <p className="muted">Your current key matches the pinned one.</p>
        )}
      </div>
    </section>
  );
}
