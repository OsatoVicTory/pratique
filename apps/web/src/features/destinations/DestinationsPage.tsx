import { ArrowLeft, CircleCheck, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { isAddress } from "viem";
import { useAccount, usePublicClient } from "wagmi";

import { useSession, useWrite } from "../../app/Layout";
import { useChainNow } from "../../chain/chainTime";
import { vaultAbi } from "../../chain/generated/contracts";
import { useVault } from "../../chain/useVault";
import { statusOf, type Destination, type DestStatus } from "../../chain/vaultReads";
import { AddressFull } from "../../ui/AddressFull";
import { KeyBadge, NeedVault, PageHead, Skeleton } from "../../ui/kit";
import { Notice } from "../../ui/Notice";
import { DestinationRow, UsableAnnouncer } from "../../ui/Timeline";
import { period } from "../../ui/time";
import { EVM_CHAIN_ID } from "../../wallet/intentText";
import { knownAddresses, rememberAddress } from "../lookalike/history";
import { LookalikeGate } from "../lookalike/LookalikeGate";
import { lookalikesOf } from "../lookalike/match";
import { signAdd } from "./addText";

const FILTERS: { key: "all" | DestStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "usable", label: "Usable" },
  { key: "waiting", label: "Waiting" },
  { key: "cancelled", label: "Cancelled" },
];

export function DestinationsPage({ adding = false }: { adding?: boolean }) {
  const { vault } = useSession();
  const { address } = useAccount();
  if (!vault) return <NeedVault connected={!!address} />;
  return adding ? <AddAddress vault={vault} /> : <List vault={vault} />;
}

function List({ vault }: { vault: `0x${string}` }) {
  const { run, busy } = useSession();
  const publicClient = usePublicClient();
  const write = useWrite();
  const { now } = useChainNow(publicClient);
  const { view, error, reload } = useVault(publicClient, vault);
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const filter = (params.get("show") ?? "all") as "all" | DestStatus;

  useEffect(() => {
    if (view && hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "center" });
  }, [view, hash]);

  const rows = (view?.dests ?? []).slice().reverse().filter((d) => filter === "all" || (now !== null && statusOf(d, now) === filter));
  const cancel = (d: Destination) => void run(async () => `Cancelled. ${d.label} can't receive funds. (transaction ${await write(vault, vaultAbi, "cancelAdd", [d.address])})`);

  return (
    <section>
      <PageHead
        eyebrow="Addresses"
        title="Approved addresses"
        lead={view ? `Your waiting period: ${period(view.delay)}. Money can only leave the vault to these addresses.` : undefined}
        action={
          <Link to="/destinations/new" className="btn btn-primary w-full sm:w-auto">
            <Plus aria-hidden size={16} /> Add address
          </Link>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            className={`min-h-11 rounded-full border px-4 text-sm font-medium ${filter === f.key ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-field"}`}
            onClick={() => setParams(f.key === "all" ? {} : { show: f.key })}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="card overflow-hidden">
        {!view ? (
          error ? (
            <div className="p-6">
              <p className="text-sub">We couldn't reach the testnet right now. Your vault is unaffected.</p>
              <button type="button" className="btn btn-quiet mt-3" onClick={reload}>
                Try again
              </button>
            </div>
          ) : (
            <div className="p-6">
              <p className="mb-3 text-sub">Reading your vault on testnet…</p>
              <Skeleton />
            </div>
          )
        ) : view.dests.length === 0 ? (
          <p className="m-6 rounded-panel border border-dashed border-field p-5 text-sub">
            No approved addresses yet. Add one — it becomes usable after your waiting period ({period(view.delay)}).
          </p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-sub">No addresses in this view.</p>
        ) : (
          <ul>
            {rows.map((d) => (
              <DestinationRow key={d.address} d={d} delay={view.delay} now={now} onCancel={cancel} busy={busy} />
            ))}
          </ul>
        )}
        {view && <UsableAnnouncer rows={view.dests} now={now} />}
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-sub">
        Cancelling needs only your <KeyBadge kind="everyday" />
      </p>
    </section>
  );
}

function AddAddress({ vault }: { vault: `0x${string}` }) {
  const { native, connectNative, run, busy } = useSession();
  const publicClient = usePublicClient();
  const write = useWrite();
  const navigate = useNavigate();
  const { view } = useVault(publicClient, vault);
  const [to, setTo] = useState("");
  const [label, setLabel] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [step, setStep] = useState<0 | 1 | 2>(0);

  const list = view?.dests ?? [];
  const history = knownAddresses();
  const known = [...list.map((d) => d.address), ...history];
  const valid = isAddress(to);
  const imitates = valid ? lookalikesOf(to, known) : [];
  const already = valid ? list.find((d) => !d.cancelled && d.address.toLowerCase() === to.toLowerCase()) : undefined;
  const labelOf = (a: string) => {
    const d = list.find((x) => x.address.toLowerCase() === a.toLowerCase());
    return d ? `Approved as “${d.label}”` : "Seen in this browser";
  };

  async function add(): Promise<string> {
    if (!isAddress(to)) throw new Error("Enter the full 0x address.");
    if (imitates.length > 0 && !confirmed) throw new Error("Tick “I have checked the full address” first.");
    if (!publicClient || !vault) throw new Error("Connect QoreX on the EVM side first.");
    try {
      const signer = native ?? (await connectNative());
      if (!signer) throw new Error("Connect QoreX first.");
      setStep(1);
      const { nonce, expiry, sig } = await signAdd(signer, vault, to, (await publicClient.getBlock()).timestamp);
      setStep(2);
      const hash = await write(vault, vaultAbi, "requestAdd", [to, label.trim(), nonce, expiry, sig]);
      rememberAddress(to);
      return `Added. It becomes active after the waiting period (transaction ${hash}).`;
    } finally {
      setStep(0);
    }
  }

  const invalidMsg = to.length > 0 && !valid ? "That isn't a full address. It should be 0x followed by 40 characters (0–9, a–f)." : null;
  const canContinue = !!view && valid && !already && !!label.trim() && (imitates.length === 0 || confirmed);

  return (
    <section className="mx-auto max-w-3xl">
      <Link to="/destinations" className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-sub hover:text-ink">
        <ArrowLeft aria-hidden size={16} /> Approved addresses
      </Link>
      <PageHead eyebrow="Addresses" title="Add an address" lead="It becomes usable after your waiting period. You can cancel it any time before then." />
      <div className="card p-6 sm:p-8">
        <label htmlFor="label" className="mb-1.5 block text-sm font-medium">
          Label
        </label>
        <input id="label" className="field" value={label} maxLength={64} placeholder="My exchange" onChange={(e) => setLabel(e.target.value)} disabled={step > 0} />
        <p className="mt-1.5 text-sm text-sub">Give it a name you'll recognise, like “My exchange”. Up to 64 bytes.</p>

        <label htmlFor="to" className="mt-6 mb-1.5 block text-sm font-medium">
          Address
        </label>
        <input
          id="to"
          className="field addr"
          value={to}
          spellCheck={false}
          autoComplete="off"
          placeholder="0x…"
          aria-invalid={!!invalidMsg}
          aria-describedby="to-help"
          disabled={step > 0}
          onChange={(e) => {
            setTo(e.target.value.trim());
            setConfirmed(false);
          }}
        />
        <div id="to-help" className="mt-2 min-h-6 text-[15px]">
          {valid && <AddressFull address={to} className="block rounded-[10px] bg-soft px-3 py-2" />}
          {invalidMsg && <p className="text-bad">{invalidMsg}</p>}
          {already && <p className="mt-2 text-sub">Already on your list as “{already.label}”.</p>}
          {valid && !already && imitates.length === 0 && view && (
            <p className="mt-2 flex items-center gap-1.5 text-ok">
              <CircleCheck aria-hidden size={16} /> No look-alikes among your {list.length} approved and {history.length} known addresses.
            </p>
          )}
        </div>

        <LookalikeGate
          candidate={to}
          imitates={imitates}
          labelOf={labelOf}
          confirmed={confirmed}
          onConfirm={setConfirmed}
          onReject={() => {
            setTo("");
            setConfirmed(false);
          }}
        />

        <h2 className="mt-8 text-lg font-semibold">What happens next</h2>
        <ol className="mt-3 space-y-2">
          {[
            "Approve with your post-quantum key (QoreX prompt 1)",
            "Send the request (QoreX prompt 2)",
            `Wait ${view ? period(view.delay) : "the waiting period"} — you can cancel any time before then`,
          ].map((s, i) => (
            <li key={s} className={`flex items-center gap-3 rounded-[12px] px-3 py-2 ${step === i + 1 ? "bg-wait-tint font-semibold text-wait" : ""}`}>
              <span className="num grid size-7 shrink-0 place-items-center rounded-full border border-field text-sm">{i + 1}</span>
              {s}
              {step === i + 1 && <span className="ml-auto text-sm">Waiting for QoreX…</span>}
            </li>
          ))}
        </ol>

        {valid && (
          <div className="mt-6">
            <p className="text-sm font-medium">{step === 1 ? "Step 1 of 2 · Approve in QoreX." : "QoreX will show this text."} Check that the address matches:</p>
            <pre className="addr mt-2 overflow-x-auto rounded-[12px] border border-line bg-soft p-3 text-[13px] whitespace-pre">
              pratique-v1|add|{EVM_CHAIN_ID.toString()}|{vault.toLowerCase()}|<mark className="rounded bg-wait-tint px-0.5 text-wait">{to.toLowerCase()}</mark>|‹one-time code›|‹expiry›
            </pre>
            <p className="mt-1.5 text-sm text-sub">The last two parts are a one-time code and an expiry ten minutes ahead, filled in when you continue.</p>
          </div>
        )}
        {step === 2 && <p className="mt-4 font-medium text-wait">Step 2 of 2 · Sending the request… (confirm in QoreX)</p>}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            className="btn btn-primary w-full sm:w-auto"
            disabled={busy || !canContinue}
            onClick={() =>
              void run(add).then((ok) => {
                if (ok) navigate(`/destinations#${to}`);
              })
            }
          >
            {imitates.length > 0 ? "Continue with this new address" : "Continue to approval"}
          </button>
          <KeyBadge kind="pq" />
        </div>
      </div>
      {!view && <Notice>Reading your approved addresses to check for look-alikes…</Notice>}
    </section>
  );
}
