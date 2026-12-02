import { useEffect, useState } from "react";
import { parseEventLogs } from "viem";
import { usePublicClient } from "wagmi";

import { useSession } from "../../app/Layout";
import { DEPLOY_BLOCK, vaultAbi } from "../../chain/generated/contracts";
import { AddressFull } from "../../ui/AddressFull";
import { Notice } from "../../ui/Notice";

interface Row {
  key: string;
  block: bigint;
  name: string;
  args: Record<string, unknown>;
}

export function ActivityPage() {
  const { vault } = useSession();
  const publicClient = usePublicClient();
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    if (!publicClient || !vault) return;
    publicClient
      .getLogs({ address: vault, fromBlock: DEPLOY_BLOCK, toBlock: "latest" })
      .then((logs) =>
        setRows(
          parseEventLogs({ abi: vaultAbi, logs })
            .map((l) => ({ key: `${l.transactionHash}-${l.logIndex}`, block: l.blockNumber, name: l.eventName, args: l.args as Record<string, unknown> }))
            .reverse(),
        ),
      )
      .catch(() => setRows([]));
  }, [publicClient, vault]);

  if (!vault) return <Notice>Create your vault first.</Notice>;
  return (
    <section>
      <h1>Activity</h1>
      {rows === null && <p className="muted">Loading…</p>}
      {rows?.length === 0 && <p className="muted">Nothing yet.</p>}
      {rows?.map((r) => (
        <article className="card" key={r.key}>
          <strong>{r.name}</strong> <span className="muted">block {r.block.toString()}</span>
          {Object.entries(r.args).map(([k, v]) => (
            <p key={k}>
              {k}: {typeof v === "string" && /^0x[0-9a-fA-F]{40}$/.test(v) ? <AddressFull address={v} /> : String(v)}
            </p>
          ))}
        </article>
      ))}
    </section>
  );
}
