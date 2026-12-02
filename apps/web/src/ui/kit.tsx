/** Small shared pieces: key badges, status labels, links, copy buttons. */
import { ArrowUpRight, Check, CircleCheck, CircleDashed, CircleX, Copy, KeyRound, ShieldCheck, TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { txUrl } from "../chain/testnet";

/** Which key an action needs, so nobody has to learn the jargon first. */
export function KeyBadge({ kind }: { kind: "everyday" | "pq" }) {
  return kind === "pq" ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink">
      <ShieldCheck aria-hidden size={14} /> Post-quantum approval
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink">
      <KeyRound aria-hidden size={14} /> Everyday key
    </span>
  );
}

export type Tone = "wait" | "ok" | "warn" | "bad" | "off";

const TONE: Record<Tone, { cls: string; Icon: typeof Check }> = {
  wait: { cls: "bg-wait-tint text-wait", Icon: CircleDashed },
  ok: { cls: "bg-ok-tint text-ok", Icon: CircleCheck },
  warn: { cls: "bg-warn-tint text-warn", Icon: TriangleAlert },
  bad: { cls: "bg-bad-tint text-bad", Icon: CircleX },
  off: { cls: "bg-off-tint text-off", Icon: CircleX },
};

/** A status as icon + word + colour, never colour alone. */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  const { cls, Icon } = TONE[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold ${cls}`}>
      <Icon aria-hidden size={15} strokeWidth={2.25} />
      {children}
    </span>
  );
}

export function ExternalLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1 font-medium text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink ${className}`}
    >
      {children}
      <ArrowUpRight aria-hidden size={14} />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** A transaction link to the explorer, with the full hash available to copy. */
export function TxLink({ hash, children = "Transaction" }: { hash: string; children?: ReactNode }) {
  return <ExternalLink href={txUrl(hash)}>{children}</ExternalLink>;
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-quiet min-h-9 px-3 text-sm"
      onClick={() =>
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
    >
      {done ? <Check aria-hidden size={15} /> : <Copy aria-hidden size={15} />}
      {done ? "Copied" : label}
    </button>
  );
}

/** A page title block with an optional action on the right. */
export function PageHead({ eyebrow, title, lead, action }: { eyebrow?: string; title: string; lead?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1>
        {lead && <p className="mt-2 max-w-2xl text-sub">{lead}</p>}
      </div>
      {action}
    </div>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-16 rounded-panel bg-soft" />
      ))}
    </div>
  );
}

/** Shown on vault pages before a wallet is connected or a vault exists. */
export function NeedVault({ connected }: { connected: boolean }) {
  return (
    <div className="card mx-auto max-w-xl p-8 text-center">
      <h1 className="text-2xl font-semibold">{connected ? "Create your vault first" : "Connect QoreX to see your vault"}</h1>
      <p className="mt-3 text-sub">
        {connected ? "This page shows your vault once it exists. It takes one QoreX prompt." : "Nothing is shared until you connect. QoreX holds your post-quantum key."}
      </p>
      <Link to="/" className="btn btn-primary mt-6">
        {connected ? "Create your vault" : "Go to the start page"}
      </Link>
    </div>
  );
}
