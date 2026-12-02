import { ArrowRight, Plus, Send as SendIcon, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAccount, usePublicClient } from "wagmi";

import { useSession, useWrite } from "../../app/Layout";
import { useChainNow } from "../../chain/chainTime";
import { vaultAbi } from "../../chain/generated/contracts";
import { useVault } from "../../chain/useVault";
import { statusOf } from "../../chain/vaultReads";
import { AddressFull } from "../../ui/AddressFull";
import { CopyButton, KeyBadge, PageHead, Skeleton, Status } from "../../ui/kit";
import { LimitMeter } from "../../ui/LimitMeter";
import { Notice } from "../../ui/Notice";
import { DestinationRow, UsableAnnouncer } from "../../ui/Timeline";
import { localAndUtc, period } from "../../ui/time";
import { currentKeyHash } from "../../wallet/keyStatus";
import { Landing } from "../home/Landing";
import { CreateVault } from "./CreateVault";

interface KeyView {
  pinned: `0x${string}`;
  current: `0x${string}` | null;
  pendingKey: readonly [`0x${string}`, bigint];
}

export function VaultPage() {
  const { vault } = useSession();
  const { address } = useAccount();
  if (!address) return <Landing />;
  if (!vault) return <CreateVault />;
  return <Overview vault={vault} owner={address} />;
}

function Overview({ vault, owner }: { vault: `0x${string}`; owner: `0x${string}` }) {
  const publicClient = usePublicClient();
  const { now } = useChainNow(publicClient);
  const { view, error, reload } = useVault(publicClient, vault);

  if (!view)
    return error ? (
      <Notice kind="error">
        We couldn't reach the testnet right now. Your vault is unaffected.{" "}
        <button type="button" className="underline" onClick={reload}>
          Try again
        </button>
      </Notice>
    ) : (
      <>
        <p className="mb-4 text-sub">Reading your vault on testnet…</p>
        <Skeleton />
      </>
    );

  const statuses = view.dests.map((d) => (now === null ? null : statusOf(d, now)));
  const usable = statuses.filter((s) => s === "usable").length;
  const waiting = statuses.filter((s) => s === "waiting").length;
  const raisesReady = [view.qor.raise, view.fusd.raise].filter((r) => r && now !== null && now >= r.activeAt).length;
  const first = [...view.dests].reverse().slice(0, 3);

  return (
    <section>
      <PageHead
        eyebrow="Your vault"
        title={`${view.qor.balance} QOR · ${view.fusd.balance} fUSD`}
        lead={
          <>
            Waiting period for new addresses: {period(view.delay)}. {error && `Couldn't refresh — showing data from ${view.readAt.toLocaleTimeString("en-GB")}. Retrying…`}
          </>
        }
        action={
          view.dests.length === 0 ? (
            <Link to="/destinations/new" className="btn btn-primary w-full sm:w-auto">
              <Plus aria-hidden size={16} /> Add your first address
            </Link>
          ) : (
            <Link to="/send" className="btn btn-primary w-full sm:w-auto">
              <SendIcon aria-hidden size={16} /> Send
            </Link>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="card p-6">
          <p className="eyebrow">Vault address</p>
          <AddressFull address={vault} className="mt-2 block text-[15px]" />
          <div className="mt-5 flex flex-wrap gap-2">
            <Status tone="ok">{usable} usable</Status>
            <Status tone="wait">{waiting} waiting</Status>
          </div>
          <p className="mt-4 text-[15px] text-sub">Money leaves this vault only to approved addresses: everyday sends within the limit, bigger ones with your post-quantum approval.</p>
          {raisesReady > 0 && (
            <p className="mt-4">
              <Link to="/limits" className="inline-flex items-center gap-1.5 font-medium text-wait underline underline-offset-4">
                {raisesReady} raise{raisesReady > 1 ? "s" : ""} ready to apply <ArrowRight aria-hidden size={15} />
              </Link>
            </p>
          )}
        </div>
        <div className="card space-y-5 p-6">
          <h2 className="text-lg font-semibold">Today (UTC day)</h2>
          <LimitMeter token="QOR" limit={view.qor.limit} spent={view.qor.spent} now={now} />
          <LimitMeter token="fUSD" limit={view.fusd.limit} spent={view.fusd.spent} now={null} />
        </div>
      </div>

      <div className="card mt-4 overflow-hidden">
        <div className="flex items-center justify-between px-6 pt-5">
          <h2 className="text-lg font-semibold">Approved addresses</h2>
          <Link to="/destinations" className="inline-flex min-h-11 items-center gap-1 font-medium underline decoration-line underline-offset-4">
            See all <ArrowRight aria-hidden size={15} />
          </Link>
        </div>
        {first.length === 0 ? (
          <p className="m-6 rounded-panel border border-dashed border-field p-5 text-sub">
            No approved addresses yet. Add one — it becomes usable after your waiting period ({period(view.delay)}).
          </p>
        ) : (
          <ul>
            {first.map((d) => (
              <DestinationRow key={d.address} d={d} delay={view.delay} now={now} />
            ))}
          </ul>
        )}
        <UsableAnnouncer rows={view.dests} now={now} />
      </div>

      <div className="card mt-4 p-6">
        <h2 className="text-lg font-semibold">Deposit</h2>
        <p className="mt-2 text-sub">Send QOR to the vault address, or transfer fUSD to it. fUSD must be converted from the bank coin first.</p>
        <div className="mt-4 flex flex-col gap-3 rounded-panel bg-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <AddressFull address={vault} className="text-[15px]" />
          <CopyButton text={vault} label="Copy address" />
        </div>
      </div>

      <KeyCard vault={vault} owner={owner} now={now} />
    </section>
  );
}

/** The pinned post-quantum key, and the delayed re-pin after a key rotation. */
function KeyCard({ vault, owner, now }: { vault: `0x${string}`; owner: `0x${string}`; now: number | null }) {
  const { run, busy } = useSession();
  const publicClient = usePublicClient();
  const write = useWrite();
  const [k, setK] = useState<KeyView | null>(null);

  useEffect(() => {
    if (!publicClient) return;
    const r = (functionName: string) => publicClient.readContract({ address: vault, abi: vaultAbi, functionName, args: [] } as never) as Promise<never>;
    Promise.all([r("ownerKeyHash"), currentKeyHash(publicClient, owner), r("pendingKey")])
      .then(([pinned, current, pendingKey]) => setK({ pinned, current, pendingKey }))
      .catch(() => setK(null));
  }, [publicClient, vault, owner]);

  if (!k) return null;
  const rotated = k.current !== null && k.current !== k.pinned;
  const pendingAt = Number(k.pendingKey[1]);
  return (
    <div className="card mt-4 p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <ShieldCheck aria-hidden size={20} /> Post-quantum key
      </h2>
      <p className="mt-3 text-sm text-sub">Pinned key hash</p>
      <code className="addr mt-1 block text-[13px]">{k.pinned}</code>
      {rotated ? (
        <div className="mt-4 space-y-3">
          <Notice kind="error">Your post-quantum key changed since this vault was set up. Re-pin it; the new key works after the waiting period.</Notice>
          {pendingAt > 0 ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <span className="text-sub">Re-pin takes effect at {localAndUtc(pendingAt, now ?? undefined)}.</span>
              <button className="btn btn-primary" disabled={busy} onClick={() => void run(async () => `Re-pinned (transaction ${await write(vault, vaultAbi, "applyRepin", [])}).`)}>
                Apply re-pin
              </button>
              <button className="btn btn-quiet" disabled={busy} onClick={() => void run(async () => `Re-pin cancelled (transaction ${await write(vault, vaultAbi, "cancelRepin", [])}).`)}>
                Cancel re-pin
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn btn-primary" disabled={busy} onClick={() => void run(async () => `Re-pin requested (transaction ${await write(vault, vaultAbi, "requestRepin", [])}).`)}>
                Re-pin to my new key
              </button>
              <KeyBadge kind="everyday" />
            </div>
          )}
        </div>
      ) : (
        <p className="mt-3">
          <Status tone="ok">Your current key matches the pinned one</Status>
        </p>
      )}
    </div>
  );
}
