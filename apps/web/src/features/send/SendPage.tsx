import { useState } from "react";
import { isAddress, parseEther, parseUnits, type Address } from "viem";
import { useAccount, usePublicClient } from "wagmi";

import { useSession, useWrite } from "../../app/Layout";
import { useChainNow } from "../../chain/chainTime";
import { FUSD_ADDRESS, vaultAbi } from "../../chain/generated/contracts";
import { useVault } from "../../chain/useVault";
import { statusOf } from "../../chain/vaultReads";
import { AddressFull } from "../../ui/AddressFull";
import { KeyBadge, NeedVault, PageHead, Status } from "../../ui/kit";
import { LimitMeter, meterState } from "../../ui/LimitMeter";
import { duration } from "../../ui/time";
import { EVM_CHAIN_ID } from "../../wallet/intentText";
import { signLarge } from "./largeText";

const QOR: Address = "0x0000000000000000000000000000000000000000";
const OTHER = "other";

export function SendPage() {
  const { vault } = useSession();
  const { address } = useAccount();
  if (!vault) return <NeedVault connected={!!address} />;
  return <SendForm vault={vault} />;
}

function SendForm({ vault }: { vault: `0x${string}` }) {
  const { native, connectNative, run, busy } = useSession();
  const publicClient = usePublicClient();
  const write = useWrite();
  const { now } = useChainNow(publicClient);
  const { view } = useVault(publicClient, vault);
  const [token, setToken] = useState<Address>(QOR);
  const [pick, setPick] = useState("");
  const [typedTo, setTypedTo] = useState("");
  const [amount, setAmount] = useState("");
  const [big, setBig] = useState(false);

  const dests = view?.dests ?? [];
  const usable = now === null ? [] : dests.filter((d) => statusOf(d, now) === "usable");
  const waiting = now === null ? [] : dests.filter((d) => statusOf(d, now) === "waiting");
  const to = pick === OTHER ? typedTo : pick;
  const chosen = dests.find((d) => d.address.toLowerCase() === to.toLowerCase());
  const symbol = token === QOR ? "QOR" : "fUSD";
  const t = token === QOR ? view?.qor : view?.fusd;
  const typed = /^\d+(\.\d+)?$/.test(amount) ? Number(amount) : 0;
  const over = t ? meterState(t.limit, t.spent, typed).over : false;
  const units = () => (token === QOR ? parseEther(amount) : parseUnits(amount, 6));
  const name = chosen ? chosen.label : "this address";

  async function send(): Promise<string> {
    if (!isAddress(to)) throw new Error("Enter the full 0x address.");
    return `Sent (transaction ${await write(vault, vaultAbi, "send", [token, to, units()])}).`;
  }

  async function sendLarge(): Promise<string> {
    if (!isAddress(to)) throw new Error("Enter the full 0x address.");
    if (!publicClient) throw new Error("Connect QoreX on the EVM side first.");
    const signer = native ?? (await connectNative());
    if (!signer) throw new Error("Connect QoreX first.");
    const value = units();
    const { nonce, expiry, sig } = await signLarge(signer, vault, to, token, value, (await publicClient.getBlock()).timestamp);
    return `Big send done (transaction ${await write(vault, vaultAbi, "sendLarge", [token, to, value, nonce, expiry, sig])}).`;
  }

  const ready = !!amount && isAddress(to);

  return (
    <section className="mx-auto max-w-3xl">
      <PageHead eyebrow="Send" title="Send from your vault" lead="Only to approved addresses. Within today's limit it needs only your everyday key." />
      <div className="card p-6 sm:p-8">
        <label htmlFor="to" className="mb-1.5 block text-sm font-medium">
          To
        </label>
        <select id="to" className="field" value={pick} onChange={(e) => { setPick(e.target.value); setBig(false); }}>
          <option value="">{view ? (usable.length ? "Choose a usable address" : "No usable addresses yet") : "Reading your addresses…"}</option>
          {usable.map((d) => (
            <option key={d.address} value={d.address}>
              {d.label}
            </option>
          ))}
          <option value={OTHER}>Another address…</option>
        </select>
        {pick === OTHER && (
          <input
            aria-label="Address to send to"
            className="field addr mt-2"
            value={typedTo}
            placeholder="0x…"
            spellCheck={false}
            onChange={(e) => setTypedTo(e.target.value.trim())}
          />
        )}
        {isAddress(to) && <AddressFull address={to} className="mt-2 block rounded-[10px] bg-soft px-3 py-2 text-[15px]" />}

        <fieldset className="mt-6">
          <legend className="mb-1.5 text-sm font-medium">Token</legend>
          <div className="flex gap-2">
            {[
              { v: QOR, l: "QOR" },
              { v: FUSD_ADDRESS as Address, l: "fUSD" },
            ].map((o) => (
              <label key={o.l} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 ${token === o.v ? "border-ink bg-soft" : "border-line"}`}>
                <input type="radio" name="token" className="accent-ink" checked={token === o.v} onChange={() => { setToken(o.v); setBig(false); }} />
                {o.l}
              </label>
            ))}
          </div>
        </fieldset>

        <label htmlFor="amount" className="mt-6 mb-1.5 block text-sm font-medium">
          Amount
        </label>
        <div className="relative">
          <input id="amount" className="field num pr-16" inputMode="decimal" placeholder="0.5" value={amount} onChange={(e) => { setAmount(e.target.value); setBig(false); }} />
          <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-sub">{symbol}</span>
        </div>

        {t && (
          <div className="mt-6 rounded-panel bg-soft p-4">
            <LimitMeter token={symbol} limit={t.limit} spent={t.spent} typed={typed} now={token === QOR ? now : null} />
            {over && (
              <p className="mt-3 text-[15px]">
                That's over today's limit of {t.limit} {symbol}. A big send needs your post-quantum approval for this exact amount and address.
              </p>
            )}
          </div>
        )}

        {big ? (
          <div className="fade-in mt-6 rounded-panel border border-ink p-5">
            <p className="font-semibold">
              Send {amount} {symbol} to {name}, outside your daily limit, once.
            </p>
            <p className="mt-3 text-sm font-medium">QoreX will show this text. Check the amount and address:</p>
            <pre className="addr mt-2 overflow-x-auto rounded-[12px] border border-line bg-soft p-3 text-[13px] whitespace-pre">
              pratique-v1|large|{EVM_CHAIN_ID.toString()}|{vault.toLowerCase()}|<mark className="rounded bg-wait-tint px-0.5 text-wait">{to.toLowerCase()}</mark>|{token.toLowerCase()}|
              <mark className="rounded bg-wait-tint px-0.5 text-wait">{(() => { try { return units().toString(); } catch { return "?"; } })()}</mark>|‹one-time code›|‹expiry›
            </pre>
            <p className="mt-1.5 text-sm text-sub">The amount is in the token's smallest unit. Then QoreX asks you to send it (step 2 of 2).</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button className="btn btn-primary w-full sm:w-auto" disabled={busy || !ready} onClick={() => void run(sendLarge)}>
                Approve and send
              </button>
              <button className="btn btn-quiet w-full sm:w-auto" disabled={busy} onClick={() => setBig(false)}>
                Back
              </button>
              <KeyBadge kind="pq" />
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            {over ? (
              <>
                <button className="btn btn-primary w-full sm:w-auto" disabled={busy || !ready} onClick={() => setBig(true)}>
                  Continue as big send
                </button>
                <KeyBadge kind="pq" />
              </>
            ) : (
              <>
                <button className="btn btn-primary w-full sm:w-auto" disabled={busy || !ready} onClick={() => void run(send)}>
                  {amount ? `Send ${amount} ${symbol}` : "Send"}
                </button>
                <KeyBadge kind="everyday" />
                <button type="button" className="text-sm font-medium text-sub underline underline-offset-4 hover:text-ink sm:ml-auto" disabled={busy || !ready} onClick={() => setBig(true)}>
                  Use a big send instead
                </button>
              </>
            )}
          </div>
        )}

        {waiting.length > 0 && (
          <div className="mt-8 border-t border-line pt-5">
            <p className="text-sm font-medium">Waiting addresses can't be chosen yet:</p>
            <ul className="mt-2 space-y-2">
              {waiting.map((d) => (
                <li key={d.address} className="flex flex-wrap items-center gap-2">
                  <Status tone="wait">{d.label}</Status>
                  <span className="num text-sm text-sub">usable in {duration(d.activeAt - (now ?? 0))}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
