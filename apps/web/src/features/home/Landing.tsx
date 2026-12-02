/**
 * The public front page: the idea, the real product reading the demo vault
 * live from testnet, and how to check it. Readable without a wallet.
 */
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { qorechainTestnet } from "@qorechain/evm";
import { ArrowDown, ArrowRight, CircleX, KeyRound, ShieldCheck } from "lucide-react";
import { usePublicClient } from "wagmi";

import { FACTORY_ADDRESS, FUSD_ADDRESS } from "../../chain/generated/contracts";
import { useChainNow } from "../../chain/chainTime";
import { DEMO_LOOKALIKE, DEMO_VAULT, EXPLORER, RECORDED_TXS, addressUrl, txUrl } from "../../chain/testnet";
import { useVault } from "../../chain/useVault";
import { AddressFull } from "../../ui/AddressFull";
import { CopyButton, ExternalLink, Skeleton, Status } from "../../ui/kit";
import { LimitMeter } from "../../ui/LimitMeter";
import { CONTRACT_MESSAGES } from "../../ui/refusals";
import { DestinationRow } from "../../ui/Timeline";
import { period } from "../../ui/time";
import { LookalikeStrip } from "../lookalike/LookalikeGate";

const PROBLEM_SOURCE = "https://cylab.cmu.edu/news/2026/01/07-blockchain-address-poisoning.html";
const text = (k: string) => CONTRACT_MESSAGES[k] as string;

export function Landing() {
  return (
    <div className="-mt-8">
      <Hero />
      <Problem />
      <HowItWorks />
      <TwoKeys />
      <Attacker />
      <TryIt />
      <OnChain />
    </div>
  );
}

function Hero() {
  return (
    <section aria-labelledby="hero-title" className="pt-6 sm:pt-20">
      <div className="mx-auto max-w-3xl text-center">
        <p className="eyebrow mb-5 hidden sm:block">Post-quantum vault · QoreChain testnet</p>
        <h1 id="hero-title" className="text-[2.25rem] leading-[1.05] font-semibold tracking-[-0.04em] text-balance sm:text-6xl lg:text-[4.25rem]">
          Money only goes where you said it could.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-sub sm:mt-5 sm:text-lg">
          An exchange-style withdrawal whitelist for your own wallet: approving a new address takes your post-quantum key and a waiting period.
        </p>
        <div className="mt-6 flex flex-col items-center justify-center gap-1 sm:mt-8 sm:flex-row sm:gap-5">
          <ConnectButton.Custom>
            {({ openConnectModal, mounted }) => (
              <button type="button" className="btn btn-primary w-full gap-3 py-3 pr-2 pl-6 text-base sm:w-auto" disabled={!mounted} onClick={openConnectModal}>
                Connect QoreX to start
                <span className="grid size-8 place-items-center rounded-full bg-white text-ink">
                  <ArrowRight aria-hidden size={16} />
                </span>
              </button>
            )}
          </ConnectButton.Custom>
          <a href="#how" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink">
            How it works <ArrowDown aria-hidden size={16} />
          </a>
        </div>
        <p className="mt-2 text-[13px] text-sub sm:mt-5 sm:text-sm">Runs on QoreChain testnet · no sign-up · about 7 minutes to try</p>
      </div>
      <DemoVault />
    </section>
  );
}

/** The key visual, fed by the demo vault on testnet. */
function DemoVault() {
  const client = usePublicClient({ chainId: qorechainTestnet.id });
  const { now, stale } = useChainNow(client);
  const { view, error, reload } = useVault(client, DEMO_VAULT);
  const exchange = view?.dests[0];

  return (
    <div className="relative mx-auto mt-6 max-w-6xl sm:mt-14">
      <div aria-hidden className="absolute -inset-x-4 -top-6 bottom-12 -z-10 rounded-[40px] bg-gradient-to-b from-white to-page sm:-inset-x-8" />
      <figure className="card overflow-hidden shadow-card" aria-labelledby="demo-caption">
        <div className="flex flex-col gap-3 border-b border-line bg-soft/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <p id="demo-caption" className="flex flex-wrap items-center gap-2 font-semibold">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full rounded-full bg-ok" />
              </span>
              Demo vault on testnet
              <span className="rounded-full border border-line bg-white px-2 py-0.5 text-xs font-medium text-sub">
                {view ? `Read live at ${view.readAt.toLocaleTimeString("en-GB")}` : "Reading…"}
              </span>
            </p>
            <AddressFull address={DEMO_VAULT} className="mt-1 block text-[13px] text-sub" />
          </div>
          {view && (
            <p className="num text-sm text-sub sm:text-right">
              Waiting period {period(view.delay)} · holds {view.qor.balance} QOR and {view.fusd.balance} fUSD
            </p>
          )}
        </div>

        {error && !view ? (
          <div className="p-6">
            <p className="text-sub">We couldn't reach the testnet right now. Nothing on this page is affected.</p>
            <button type="button" className="btn btn-quiet mt-3" onClick={reload}>
              Try again
            </button>
          </div>
        ) : (
          <div className="grid lg:grid-cols-[1.45fr_1fr]">
            <div className="border-b border-line lg:border-r lg:border-b-0">
              <div className="flex items-center justify-between px-5 pt-5 sm:px-6">
                <h2 className="text-base font-semibold">Approved addresses</h2>
                {stale && <span className="text-xs text-sub">Couldn't refresh chain time. Retrying…</span>}
              </div>
              {view ? (
                <ul className="mt-1">
                  {view.dests.map((d) => (
                    <DestinationRow key={d.address} d={d} delay={view.delay} now={now} />
                  ))}
                  <DestinationRow
                    example
                    d={{ address: "0x5d1077ab9c3e2f81d4a06b5ce91203f78a46b2d1", label: "New supplier", activeAt: (now ?? 0) + 252, cancelled: false, requestTx: null }}
                    delay={view.delay}
                    now={now === null ? null : Math.floor(now)}
                  />
                </ul>
              ) : (
                <div className="p-5 sm:p-6">
                  <p className="mb-3 text-sm text-sub">Reading the demo vault on testnet…</p>
                  <Skeleton lines={2} />
                </div>
              )}
            </div>
            <div className="space-y-6 p-5 sm:p-6">
              <div>
                <h2 className="text-base font-semibold">Today's everyday limit</h2>
                <p className="mt-1 text-sm text-sub">Sends within it need only the everyday key.</p>
                <div className="mt-4 space-y-5">
                  {view ? (
                    <>
                      <LimitMeter token="QOR" limit={view.qor.limit} spent={view.qor.spent} now={now} />
                      <LimitMeter token="fUSD" limit={view.fusd.limit} spent={view.fusd.spent} now={null} />
                    </>
                  ) : (
                    <Skeleton lines={2} />
                  )}
                </div>
              </div>
              <div className="border-t border-line pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">A look-alike, refused</h2>
                  <Status tone="bad">Refused</Status>
                </div>
                <p className="mt-1 mb-4 text-sm text-sub">
                  From the recorded attack run: a send to this address was refused because it isn't on the approved list.
                </p>
                <LookalikeStrip
                  candidate={DEMO_LOOKALIKE}
                  known={exchange?.address ?? "0x781227E1eC34D0F0D853c112A7E91Bbf323FB2A7"}
                  knownCaption={`Approved as “${exchange?.label ?? "My exchange"}”`}
                />
              </div>
            </div>
          </div>
        )}
      </figure>
      <p className="mt-3 text-center text-[13px] text-sub">
        Rows, limits and balances are read from the demo vault on testnet. The “New supplier” row is an example to show a waiting address; it isn't on chain.
      </p>
    </div>
  );
}

function Problem() {
  return (
    <section className="mx-auto mt-24 max-w-4xl text-center">
      <p className="font-display text-2xl leading-snug font-medium tracking-[-0.02em] text-balance sm:text-[1.75rem]">
        About <span className="num">17 million</span> victims and at least <span className="num">$83.8M</span> in confirmed losses (July 2022 to June 2024) came from
        address poisoning: look-alike addresses copied from your own history.
      </p>
      <p className="mt-4 text-sm text-sub">
        <ExternalLink href={PROBLEM_SOURCE}>Source: university security study, January 2026</ExternalLink>
      </p>
    </section>
  );
}

const STEPS = [
  { n: "1", title: "Approve", body: "Add an address with your post-quantum key." },
  { n: "2", title: "Wait", body: "It becomes usable after the waiting period: time to cancel if it wasn't you." },
  { n: "3", title: "Send", body: "Send to it with your everyday key, up to your daily limit. Bigger sends need one more post-quantum approval." },
];

function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="mt-24 scroll-mt-24">
      <p className="eyebrow">How it works</p>
      <h2 id="how-title" className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
        Three steps, one rule.
      </h2>
      <ol className="mt-8 grid gap-4 md:grid-cols-3">
        {STEPS.map((s) => (
          <li key={s.n} className="card p-6">
            <span className="num grid size-9 place-items-center rounded-full bg-ink text-sm font-semibold text-white">{s.n}</span>
            <h3 className="mt-5 text-xl font-semibold">{s.title}</h3>
            <p className="mt-2 leading-relaxed text-sub">{s.body}</p>
          </li>
        ))}
      </ol>
      <details className="card mt-4 p-6">
        <summary className="cursor-pointer font-semibold">The details</summary>
        <p className="mt-3 max-w-3xl leading-relaxed text-sub">
          Your QoreChain account has two keys. The everyday key is a classical secp256k1 key that signs ordinary EVM transactions. The post-quantum key is an
          ML-DSA-87 key held by QoreX. The vault pins a hash of your post-quantum key when it is created and checks every approval on chain with the{" "}
          <code className="addr">pqcVerify</code> precompile at <code className="addr">0x…0a01</code>. QoreX only lets a site send EVM transactions inside a
          window you open, so a stolen everyday key can't move money outside the vault either.
        </p>
      </details>
    </section>
  );
}

function TwoKeys() {
  const Row = ({ items }: { items: string[] }) => (
    <ul className="mt-4 space-y-3">
      {items.map((i) => (
        <li key={i} className="flex gap-3 leading-relaxed">
          <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink" />
          {i}
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-labelledby="keys-title" className="mt-24">
      <p className="eyebrow">Which key does what</p>
      <h2 id="keys-title" className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
        Making things safer never needs the post-quantum key.
      </h2>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="card p-6">
          <h3 className="flex items-center gap-2 text-xl font-semibold">
            <KeyRound aria-hidden size={20} /> Everyday key
          </h3>
          <Row items={["Send to an approved address within today's limit", "Cancel a waiting address", "Lower the daily limit"]} />
        </div>
        <div className="card p-6">
          <h3 className="flex items-center gap-2 text-xl font-semibold">
            <ShieldCheck aria-hidden size={20} /> Post-quantum approval <span className="text-base font-medium text-sub">+ waiting period</span>
          </h3>
          <Row items={["Add a new address", "Send more than today's limit (no wait, approved once for that exact amount)", "Raise the daily limit"]} />
        </div>
      </div>
    </section>
  );
}

function Attacker() {
  const tries = [
    { tried: "Add its own address with a made-up approval", why: text("BadSignature") },
    { tried: "Send 0.5 QOR to a look-alike of the approved address", why: text("UnknownDest") },
    { tried: "Raise the daily limit to 1,000 QOR with a made-up approval", why: text("BadSignature") },
    { tried: "Move 0.1 QOR straight out of the owner's account, outside the vault", why: "Refused by the chain: the account's QoreX window doesn't allow it." },
  ];
  return (
    <section aria-labelledby="attack-title" className="mt-24">
      <div className="card bg-ink p-6 text-white sm:p-10" style={{ background: "#111312" }}>
        <p className="text-xs font-semibold tracking-[0.08em] text-white/80 uppercase">What the attacker tried</p>
        <h2 id="attack-title" className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
          A stolen key can't send anywhere new.
        </h2>
        <p className="mt-3 max-w-2xl leading-relaxed text-white/80">
          In the recorded testnet run, a script holding a copy of the owner's everyday key tried four things. This is an explanation of that run: refused calls
          leave no record in the vault, so they never appear in its activity.
        </p>
        <ul className="mt-8 grid gap-3 md:grid-cols-2">
          {tries.map((t) => (
            <li key={t.tried} className="rounded-panel border border-white/15 bg-white/[0.04] p-5">
              <p className="flex items-start gap-2 font-medium">
                <CircleX aria-hidden size={18} className="mt-0.5 shrink-0 text-[#fca5a5]" />
                {t.tried}
              </p>
              <p className="mt-2 pl-[26px] text-[15px] text-white/80">
                <span className="font-semibold text-white">Refused:</span> {t.why}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function TryIt() {
  const steps = ["Switch QoreX to Testnet", "Connect and create a vault: choose “5 minutes — demo only”", "Add an address", "Wait 5 minutes (try sending early: it's refused)", "Send"];
  return (
    <section aria-labelledby="try-title" className="mt-24">
      <p className="eyebrow">Try it yourself</p>
      <h2 id="try-title" className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
        About 7 minutes, mostly waiting.
      </h2>
      <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s, i) => (
          <li key={s} className="card flex gap-3 p-5 lg:flex-col">
            <span className="num grid size-8 shrink-0 place-items-center rounded-full border border-field text-sm font-semibold">{i + 1}</span>
            <span className="leading-relaxed">{s}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function OnChain() {
  const items = [
    { label: "Vault factory", address: FACTORY_ADDRESS },
    { label: "Demo vault from the recorded run (5-minute wait)", address: DEMO_VAULT },
    { label: "fUSD token (6 decimals)", address: FUSD_ADDRESS },
  ];
  return (
    <section aria-labelledby="chain-title" className="mt-24">
      <p className="eyebrow">On chain</p>
      <h2 id="chain-title" className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
        Check it yourself.
      </h2>
      <p className="mt-3 max-w-2xl text-sub">
        The explorer opens on Mainnet: switch it to Testnet to see these. Approvals are checked on chain with <code className="addr">pqcVerify</code> at{" "}
        <code className="addr">0x…0a01</code>.
      </p>
      <div className="card mt-8 divide-y divide-line">
        {items.map((i) => (
          <div key={i.address} className="flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <p className="font-medium">{i.label}</p>
              <AddressFull address={i.address} className="mt-1 block text-[14px] text-sub" />
            </div>
            <div className="flex shrink-0 items-center gap-4">
              <CopyButton text={i.address} />
              <ExternalLink href={addressUrl(i.address)}>Explorer</ExternalLink>
            </div>
          </div>
        ))}
      </div>
      <h3 className="mt-10 text-xl font-semibold">Recorded run</h3>
      <ul className="card mt-4 divide-y divide-line">
        {RECORDED_TXS.map((t) => (
          <li key={t.hash} className="flex flex-col gap-1 p-5 md:flex-row md:items-center md:justify-between md:gap-6">
            <span className="font-medium">{t.label}</span>
            <a href={txUrl(t.hash)} target="_blank" rel="noreferrer" className="addr text-[13px] text-sub underline decoration-line underline-offset-4 hover:text-ink">
              {t.hash}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-sub">
        Explorer: <ExternalLink href={EXPLORER}>explore.qore.network</ExternalLink>
      </p>
    </section>
  );
}
