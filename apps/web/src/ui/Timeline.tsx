/**
 * The approved list with a per-address timeline: each row runs from
 * Requested to Usable, with a "now" marker and a countdown in chain time.
 * The same track serves a waiting limit raise, ending in its Apply button.
 */
import { useState, type ReactNode } from "react";

import { statusOf, type Destination } from "../chain/vaultReads";
import { AddressFull } from "./AddressFull";
import { CopyButton, Status, TxLink } from "./kit";
import { duration, localAndUtc, progress } from "./time";

/** The Requested → Usable track. `now` null means chain time isn't known yet. */
export function Track({ start, end, now, done, endLabel }: { start: number; end: number; now: number | null; done: boolean; endLabel: ReactNode }) {
  const p = done ? 1 : now === null ? 0 : progress(start, end, now);
  const fill = done ? "bg-ok" : "bg-wait-track";
  return (
    <div className="mt-3">
      <div className="relative h-6" aria-hidden>
        <div className="absolute top-1/2 right-2 left-2 h-1.5 -translate-y-1/2 rounded-full bg-line" />
        <div className={`track-fill absolute top-1/2 left-2 h-1.5 -translate-y-1/2 rounded-full ${fill}`} style={{ width: `calc((100% - 1rem) * ${p})` }} />
        <span className={`absolute top-1/2 left-0 size-4 -translate-y-1/2 rounded-full border-2 border-white ${fill} shadow`} />
        <span
          className={`absolute top-1/2 right-0 size-4 -translate-y-1/2 rounded-full border-2 ${done ? "border-white bg-ok" : "border-wait-track bg-white"} shadow`}
        />
        {!done && now !== null && (
          <span className="absolute top-0 h-6 w-0.5 -translate-x-1/2 rounded bg-ink" style={{ left: `calc(0.5rem + (100% - 1rem) * ${p})` }} />
        )}
      </div>
      <div className="mt-1 flex justify-between gap-4 text-[13px] text-sub">
        <span>Requested {localAndUtc(start, now ?? undefined)}</span>
        <span className="text-right">{endLabel}</span>
      </div>
      {!done && now !== null && <span className="sr-only">{Math.round(p * 100)}% of the waiting period has passed.</span>}
    </div>
  );
}

export interface RowProps {
  d: Destination;
  delay: number;
  now: number | null;
  /** Cancel is offered on waiting rows only, and only where the viewer can act. */
  onCancel?: (d: Destination) => void;
  busy?: boolean;
  example?: boolean;
}

/** One destination, with its status, full address and timeline. */
export function DestinationRow({ d, delay, now, onCancel, busy, example }: RowProps) {
  const status = now === null ? null : statusOf(d, now);
  const [confirming, setConfirming] = useState(false);
  const [open, setOpen] = useState(false);
  const requested = d.activeAt - delay;
  const tone = status === "usable" ? "ok" : status === "waiting" ? "wait" : "off";

  return (
    <li id={d.address} className={`fade-in border-b border-line px-5 py-5 last:border-b-0 sm:px-6 ${status === "cancelled" ? "bg-off-tint/50" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate text-lg font-semibold">{d.label}</h3>
          {example && <span className="rounded-full border border-line px-2 py-0.5 text-xs font-medium text-sub">Example · not on chain</span>}
        </div>
        {status === null ? (
          <span className="text-sm text-sub">Checking status…</span>
        ) : status === "usable" ? (
          <Status tone="ok">Usable</Status>
        ) : status === "waiting" ? (
          <Status tone="wait">
            Usable in <span className="num">{duration(d.activeAt - (now ?? 0))}</span>
          </Status>
        ) : (
          <Status tone="off">Cancelled</Status>
        )}
      </div>
      <AddressFull address={d.address} className="mt-2 block text-[14px] text-ink sm:text-[15px]" />

      {status !== "cancelled" && (
        <Track
          start={requested}
          end={d.activeAt}
          now={now}
          done={status === "usable"}
          endLabel={status === "usable" ? `Usable since ${localAndUtc(d.activeAt, now ?? undefined)}` : `Usable at ${localAndUtc(d.activeAt, now ?? undefined)}`}
        />
      )}
      {status === "cancelled" && <p className="mt-2 text-sm text-off">Cancelled. This address can't receive funds.</p>}

      {status === "waiting" && (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px] text-wait">Not you? Cancel it before then.</p>
          {onCancel &&
            (confirming ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" className="btn btn-primary w-full sm:w-auto" disabled={busy} onClick={() => onCancel(d)}>
                  Confirm: cancel “{d.label}”
                </button>
                <button type="button" className="btn btn-quiet w-full sm:w-auto" onClick={() => setConfirming(false)}>
                  Keep waiting
                </button>
              </div>
            ) : (
              <button type="button" className="btn btn-quiet w-full sm:w-auto" disabled={busy} onClick={() => setConfirming(true)}>
                Cancel address
              </button>
            ))}
        </div>
      )}

      {!example && (
        <div className="mt-3">
          <button type="button" className="text-sm font-medium text-sub underline decoration-line underline-offset-4 hover:text-ink" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? "Hide details" : "Details"}
          </button>
          {open && (
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
              <CopyButton text={d.address} label="Copy address" />
              {d.requestTx && <TxLink hash={d.requestTx}>Request transaction</TxLink>}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/** Screen-reader announcement when a row becomes usable, never the ticking seconds. */
export function UsableAnnouncer({ rows, now }: { rows: Destination[]; now: number | null }) {
  if (now === null) return null;
  const fresh = rows.filter((d) => !d.cancelled && now >= d.activeAt && now - d.activeAt < 20);
  return (
    <p className="sr-only" aria-live="polite">
      {fresh.map((d) => `${d.label} is now usable.`).join(" ")}
    </p>
  );
}
