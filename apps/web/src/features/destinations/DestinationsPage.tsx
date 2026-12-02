import { useEffect, useState } from "react";
import { isAddress, parseEventLogs } from "viem";
import { usePublicClient } from "wagmi";

import { useSession, useWrite } from "../../app/Layout";
import { DEPLOY_BLOCK, vaultAbi } from "../../chain/generated/contracts";
import { AddressFull } from "../../ui/AddressFull";
import { Notice } from "../../ui/Notice";
import { knownAddresses, rememberAddress } from "../lookalike/history";
import { LookalikeGate } from "../lookalike/LookalikeGate";
import { lookalikesOf } from "../lookalike/match";
import { signAdd } from "./addText";

interface Dest {
  address: `0x${string}`;
  label: string;
  activeAt: bigint;
  cancelled: boolean;
}

export function DestinationsPage() {
  const { vault, native, connectNative, run, busy } = useSession();
  const publicClient = usePublicClient();
  const write = useWrite();
  const [list, setList] = useState<Dest[] | null>(null);
  const [to, setTo] = useState("");
  const [label, setLabel] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!publicClient || !vault) return;
    (async () => {
      const logs = await publicClient.getLogs({ address: vault, fromBlock: DEPLOY_BLOCK, toBlock: "latest" });
      const adds = parseEventLogs({ abi: vaultAbi, logs, eventName: "AddRequested" });
      const cancels = new Set(parseEventLogs({ abi: vaultAbi, logs, eventName: "AddCancelled" }).map((l) => l.args.dest.toLowerCase()));
      setList(adds.map((l) => ({ address: l.args.dest, label: l.args.label, activeAt: BigInt(l.args.activeAt), cancelled: cancels.has(l.args.dest.toLowerCase()) })));
    })().catch(() => setList([]));
  }, [publicClient, vault]);

  if (!vault) return <Notice>Create your vault first.</Notice>;
  const known = [...(list ?? []).map((d) => d.address), ...knownAddresses()];
  const imitates = isAddress(to) ? lookalikesOf(to, known) : [];
  const now = BigInt(Math.floor(Date.now() / 1000));

  async function add(): Promise<string> {
    if (!isAddress(to)) throw new Error("Enter the full 0x address.");
    if (imitates.length > 0 && !confirmed) throw new Error("Tick “I have checked the full address” first.");
    if (!publicClient || !vault) throw new Error("Connect QoreX on the EVM side first.");
    const signer = native ?? (await connectNative());
    if (!signer) throw new Error("Connect QoreX first.");
    const { nonce, expiry, sig } = await signAdd(signer, vault, to, (await publicClient.getBlock()).timestamp);
    const hash = await write(vault, vaultAbi, "requestAdd", [to, label.trim(), nonce, expiry, sig]);
    rememberAddress(to);
    return `Added. It becomes active after the waiting period (transaction ${hash}).`;
  }

  return (
    <section>
      <h1>Destinations</h1>
      {list?.length === 0 && <p className="muted">No destinations yet.</p>}
      {list?.map((d) => (
        <article className="card" key={d.address}>
          <strong>{d.label}</strong>
          <p>
            <AddressFull address={d.address} />
          </p>
          <p className="muted">
            {d.cancelled ? "Cancelled" : d.activeAt > now ? `Becomes active ${new Date(Number(d.activeAt) * 1000).toLocaleString()}` : "Active"}
          </p>
          {!d.cancelled && d.activeAt > now && (
            <button className="secondary" disabled={busy} onClick={() => void run(async () => `Cancelled (transaction ${await write(vault, vaultAbi, "cancelAdd", [d.address])}).`)}>
              Cancel
            </button>
          )}
        </article>
      ))}
      <div className="card">
        <h2>Add a destination</h2>
        <label htmlFor="to">Address</label>
        <input id="to" value={to} spellCheck={false} onChange={(e) => { setTo(e.target.value.trim()); setConfirmed(false); }} />
        <label htmlFor="label">Label (up to 64 bytes)</label>
        <input id="label" value={label} maxLength={64} onChange={(e) => setLabel(e.target.value)} />
        <LookalikeGate candidate={to} imitates={imitates} confirmed={confirmed} onConfirm={setConfirmed} />
        <p>
          <button disabled={busy || !label.trim() || (imitates.length > 0 && !confirmed)} onClick={() => void run(add)}>
            Approve in QoreX and add
          </button>
        </p>
      </div>
    </section>
  );
}
