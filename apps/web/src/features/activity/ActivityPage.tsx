import { ArrowDownLeft, ArrowUpRight, CircleDashed, CircleX, Gauge, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { parseEventLogs } from "viem";
import { useAccount, usePublicClient } from "wagmi";

import { useSession } from "../../app/Layout";
import { vaultAbi } from "../../chain/generated/contracts";
import { destinationsFrom, vaultLogs } from "../../chain/vaultReads";
import { AddressFull } from "../../ui/AddressFull";
import { NeedVault, PageHead, Skeleton, TxLink } from "../../ui/kit";
import { localAndUtc } from "../../ui/time";
import { describeEvent, type EventKind, type EventText } from "./eventText";

interface Row {
  key: string;
  block: bigint;
  tx: `0x${string}`;
  text: EventText;
}

const ICON: Record<EventKind, typeof ArrowUpRight> = {
  sent: ArrowUpRight,
  requested: CircleDashed,
  cancelled: CircleX,
  limit: Gauge,
  key: ShieldCheck,
  deposit: ArrowDownLeft,
};

export function ActivityPage() {
  const { vault } = useSession();
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [times, setTimes] = useState<Record<string, number>>({});
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!publicClient || !vault) return;
    vaultLogs(publicClient, vault)
      .then((logs) => {
        const labels = new Map(destinationsFrom(logs).map((d) => [d.address.toLowerCase(), d.label]));
        const labelOf = (a: string) => labels.get(a.toLowerCase());
        const when = (u: number) => localAndUtc(u);
        const list = parseEventLogs({ abi: vaultAbi, logs })
          .map((l) => ({
            key: `${l.transactionHash}-${l.logIndex}`,
            block: l.blockNumber,
            tx: l.transactionHash,
            text: describeEvent(l.eventName, l.args as Record<string, unknown>, labelOf, when),
          }))
          .reverse();
        setRows(list);
        // Events carry no time: read each distinct block once, newest first.
        const blocks = [...new Set(list.map((r) => r.block))].slice(0, 50);
        void Promise.all(
          blocks.map((b) =>
            publicClient
              .getBlock({ blockNumber: b })
              .then((blk) => [b.toString(), Number(blk.timestamp)] as const)
              .catch(() => null),
          ),
        ).then((pairs) => setTimes(Object.fromEntries(pairs.filter((p): p is readonly [string, number] => p !== null))));
      })
      .catch(() => setError(true));
  }, [publicClient, vault]);

  if (!vault) return <NeedVault connected={!!address} />;
  return (
    <section>
      <PageHead
        eyebrow="Activity"
        title="What your vault did"
        lead="Refused attempts don't appear here: the chain rejects them, so the vault never records them. Your list and balance are unchanged."
      />
      <div className="card overflow-hidden">
        {error ? (
          <p className="p-6 text-sub">We couldn't reach the testnet right now. Your vault is unaffected. Reload the page to try again.</p>
        ) : rows === null ? (
          <div className="p-6">
            <Skeleton />
          </div>
        ) : rows.length === 0 ? (
          <p className="p-6 text-sub">Nothing has happened in this vault yet.</p>
        ) : (
          <ol>
            {rows.map((r) => {
              const Icon = ICON[r.text.kind];
              const t = times[r.block.toString()];
              return (
                <li key={r.key} className="grid gap-x-5 gap-y-1 border-b border-line px-5 py-4 last:border-b-0 sm:grid-cols-[11rem_1fr_auto] sm:px-6">
                  <span className="num text-sm text-sub">{t ? localAndUtc(t) : `Block ${r.block.toString()}`}</span>
                  <div className="min-w-0">
                    <p className="flex items-start gap-2 font-medium">
                      <Icon aria-hidden size={18} className="mt-0.5 shrink-0" />
                      {r.text.title}
                    </p>
                    {r.text.address && <AddressFull address={r.text.address} className="mt-1 block pl-[26px] text-[13px] text-sub" />}
                  </div>
                  <span className="pl-[26px] text-sm sm:pl-0">
                    <TxLink hash={r.tx}>tx</TxLink>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
