import { CircleDashed } from "lucide-react";
import { useState } from "react";
import { parseEther, parseUnits, type Address } from "viem";
import { useAccount, usePublicClient } from "wagmi";

import { useSession, useWrite } from "../../app/Layout";
import { useChainNow } from "../../chain/chainTime";
import { FUSD_ADDRESS, vaultAbi } from "../../chain/generated/contracts";
import { useVault, type TokenView } from "../../chain/useVault";
import { KeyBadge, NeedVault, PageHead, Skeleton, Status } from "../../ui/kit";
import { LimitMeter } from "../../ui/LimitMeter";
import { Track } from "../../ui/Timeline";
import { duration, localAndUtc, period } from "../../ui/time";
import { signRaise } from "./raiseText";

const QOR: Address = "0x0000000000000000000000000000000000000000";

export function LimitsPage() {
  const { vault } = useSession();
  const { address } = useAccount();
  if (!vault) return <NeedVault connected={!!address} />;
  return <Limits vault={vault} />;
}

function Limits({ vault }: { vault: `0x${string}` }) {
  const publicClient = usePublicClient();
  const { now } = useChainNow(publicClient);
  const { view } = useVault(publicClient, vault);
  return (
    <section>
      <PageHead
        eyebrow="Limits"
        title="Daily limits"
        lead="Lowering is instant and needs only your everyday key. Raising needs your post-quantum approval and waits out the waiting period."
      />
      {!view ? (
        <Skeleton lines={2} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <TokenLimits vault={vault} token={QOR} symbol="QOR" t={view.qor} delay={view.delay} now={now} />
          <TokenLimits vault={vault} token={FUSD_ADDRESS} symbol="fUSD" t={view.fusd} delay={view.delay} now={now} />
        </div>
      )}
    </section>
  );
}

function TokenLimits({ vault, token, symbol, t, delay, now }: { vault: `0x${string}`; token: Address; symbol: string; t: TokenView; delay: number; now: number | null }) {
  const { native, connectNative, run, busy } = useSession();
  const publicClient = usePublicClient();
  const write = useWrite();
  const [value, setValue] = useState("");
  const units = () => (token === QOR ? parseEther(value) : parseUnits(value, 6));
  const typed = /^\d+(\.\d+)?$/.test(value) ? Number(value) : null;

  async function raise(): Promise<string> {
    if (!publicClient) throw new Error("Connect QoreX on the EVM side first.");
    const signer = native ?? (await connectNative());
    if (!signer) throw new Error("Connect QoreX first.");
    const limit = units();
    const { nonce, expiry, sig } = await signRaise(signer, vault, token, limit, (await publicClient.getBlock()).timestamp);
    return `Raise requested; apply it after the waiting period (transaction ${await write(vault, vaultAbi, "requestRaise", [token, limit, nonce, expiry, sig])}).`;
  }

  const r = t.raise;
  const ready = r !== null && now !== null && now >= r.activeAt;

  return (
    <div className="card p-6">
      <h2 className="text-xl font-semibold">
        {symbol} <span className="num font-normal text-sub">· {t.limit} per day</span>
      </h2>
      <div className="mt-4">
        <LimitMeter token={symbol} limit={t.limit} spent={t.spent} now={token === QOR ? now : null} />
      </div>

      {r && (
        <div className="mt-6 rounded-panel border border-line p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-semibold">
              <CircleDashed aria-hidden size={18} className="text-wait" /> Raise to {r.value} {symbol} per day
            </p>
            {ready ? <Status tone="ok">Ready to apply</Status> : <Status tone="wait">Waiting · {now === null ? "…" : duration(r.activeAt - now)}</Status>}
          </div>
          <Track start={r.activeAt - delay} end={r.activeAt} now={now} done={ready} endLabel={`Can apply from ${localAndUtc(r.activeAt, now ?? undefined)}`} />
          <p className="mt-3 text-[15px] text-sub">It won't apply itself: come back after {localAndUtc(r.activeAt, now ?? undefined)} to apply it.</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              className={`btn ${ready ? "btn-primary" : "btn-quiet"}`}
              disabled={busy}
              onClick={() => void run(async () => `Raise applied (transaction ${await write(vault, vaultAbi, "applyRaise", [token])}).`)}
            >
              Apply new limit
            </button>
            <KeyBadge kind="everyday" />
          </div>
        </div>
      )}

      <label htmlFor={`v-${symbol}`} className="mt-6 mb-1.5 block text-sm font-medium">
        New daily limit
      </label>
      <div className="relative">
        <input id={`v-${symbol}`} className="field num pr-16" inputMode="decimal" placeholder="Amount per day" value={value} onChange={(e) => setValue(e.target.value)} />
        <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-sub">{symbol}</span>
      </div>
      {typed !== null && typed < t.spent && (
        <p className="mt-2 text-sm text-sub">You've already sent more than this today; everyday sends resume after 00:00 UTC.</p>
      )}
      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            className="btn btn-primary"
            disabled={busy || !value}
            onClick={() => void run(async () => `Limit lowered (transaction ${await write(vault, vaultAbi, "lowerLimit", [token, units()])}).`)}
          >
            Lower now
          </button>
          <KeyBadge kind="everyday" />
          <span className="text-sm text-sub">instant</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-quiet" disabled={busy || !value} onClick={() => void run(raise)}>
            Request a raise
          </button>
          <KeyBadge kind="pq" />
          <span className="text-sm text-sub">then waits {period(delay)}</span>
        </div>
      </div>
    </div>
  );
}
