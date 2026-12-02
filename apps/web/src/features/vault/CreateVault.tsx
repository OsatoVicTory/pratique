import { CircleCheck, CircleDashed, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { parseEther, parseUnits } from "viem";
import { useAccount, usePublicClient } from "wagmi";

import { useSession, useWrite } from "../../app/Layout";
import { FACTORY_ADDRESS, factoryAbi } from "../../chain/generated/contracts";
import { KeyBadge } from "../../ui/kit";
import { readKeyStatus, type KeyStatus } from "../../wallet/keyStatus";

const DELAYS = [
  { label: "24 hours", note: "Recommended. Time to notice and cancel an address you didn't add.", seconds: 86_400n },
  { label: "5 minutes — demo only", note: "For trying Pratique. Labelled “Demo vault” on every page.", seconds: 300n },
];

const validAmount = (v: string) => /^\d+(\.\d+)?$/.test(v.trim());

export function CreateVault() {
  const { run, busy, reloadVault } = useSession();
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const write = useWrite();
  const [delay, setDelay] = useState<bigint | null>(null);
  const [qor, setQor] = useState("");
  const [fusd, setFusd] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [key, setKey] = useState<KeyStatus | "checking" | "unknown">("checking");

  useEffect(() => {
    if (!publicClient || !address) return;
    readKeyStatus(publicClient, address)
      .then(setKey)
      .catch(() => setKey("unknown"));
  }, [publicClient, address]);

  const chosen = DELAYS.find((d) => d.seconds === delay);
  const ready = chosen && validAmount(qor) && validAmount(fusd);
  const keyBlocked = key !== "checking" && key !== "unknown" && !key.canSign;

  return (
    <section className="mx-auto max-w-2xl">
      <p className="eyebrow">Step 1 · Set up</p>
      <h1 className="mt-2 text-4xl font-semibold">Create your vault</h1>
      <p className="mt-3 text-lg text-sub">Money will only leave it to addresses you approve.</p>

      <div className="card mt-8 p-6 sm:p-8">
        <fieldset disabled={reviewing}>
          <legend className="text-lg font-semibold">Waiting period for new addresses</legend>
          <p className="mt-1 text-sm text-sub">You can't change this later. Raises to the daily limit wait the same time.</p>
          <div className="mt-4 space-y-3">
            {DELAYS.map((d) => (
              <label
                key={d.label}
                className={`flex cursor-pointer gap-3 rounded-panel border p-4 transition-colors ${delay === d.seconds ? "border-ink bg-soft" : "border-line hover:border-field"}`}
              >
                <input type="radio" name="delay" className="mt-1 size-5 accent-ink" checked={delay === d.seconds} onChange={() => setDelay(d.seconds)} />
                <span>
                  <span className="block font-semibold">{d.label}</span>
                  <span className="block text-sm text-sub">{d.note}</span>
                </span>
              </label>
            ))}
          </div>

          <h2 className="mt-8 text-lg font-semibold">Daily limits</h2>
          <p className="mt-1 text-sm text-sub">Sends above these need a post-quantum approval each time.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <AmountField id="qor" label="Daily limit, QOR" unit="QOR" value={qor} onChange={setQor} placeholder="e.g. 50" />
            <AmountField id="fusd" label="Daily limit, fUSD" unit="fUSD" value={fusd} onChange={setFusd} placeholder="e.g. 100" />
          </div>
        </fieldset>

        <div className="mt-6 rounded-panel bg-soft p-4 text-[15px]">
          {key === "checking" ? (
            <p className="flex items-center gap-2 text-sub">
              <CircleDashed aria-hidden size={18} /> Checking your post-quantum key…
            </p>
          ) : key === "unknown" ? (
            <p className="flex items-start gap-2 text-sub">
              <TriangleAlert aria-hidden size={18} className="mt-0.5 shrink-0" /> We couldn't check your post-quantum key right now. You can still try; the factory checks it too.
            </p>
          ) : key.canSign ? (
            <p className="flex items-center gap-2 font-medium text-ok">
              <CircleCheck aria-hidden size={18} /> Your post-quantum key is registered and proven.
            </p>
          ) : (
            <p className="flex items-start gap-2 font-medium text-warn">
              <TriangleAlert aria-hidden size={18} className="mt-0.5 shrink-0" />
              Your post-quantum key isn't registered yet. QoreX registers it with your first transaction: send any small testnet transaction in QoreX, then come
              back.
            </p>
          )}
        </div>

        {reviewing && chosen ? (
          <div className="fade-in mt-6 rounded-panel border border-ink p-5">
            <p className="font-semibold">Check before you create</p>
            <p className="mt-2">
              {chosen.label} waiting period (permanent) · <span className="num">{qor}</span> QOR a day · <span className="num">{fusd}</span> fUSD a day
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                className="btn btn-primary w-full sm:w-auto"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const hash = await write(FACTORY_ADDRESS, factoryAbi, "createVault", [delay, parseEther(qor), parseUnits(fusd, 6)]);
                    reloadVault();
                    return `Your vault is created (transaction ${hash}).`;
                  })
                }
              >
                {busy ? "Creating… (confirm in QoreX)" : "Create this vault"}
              </button>
              <button className="btn btn-quiet w-full sm:w-auto" disabled={busy} onClick={() => setReviewing(false)}>
                Change settings
              </button>
              <KeyBadge kind="everyday" />
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button className="btn btn-primary w-full sm:w-auto" disabled={!ready || keyBlocked} onClick={() => setReviewing(true)}>
              Create vault
            </button>
            <span className="text-sm text-sub">
              <KeyBadge kind="everyday" /> · one QoreX prompt
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

function AmountField({ id, label, unit, value, onChange, placeholder }: { id: string; label: string; unit: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input id={id} className="field pr-16" inputMode="decimal" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
        <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-sub">{unit}</span>
      </div>
    </div>
  );
}
