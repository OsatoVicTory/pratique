/**
 * Today's spend against the daily limit as a bullet graph: a bar for what was
 * sent today, a marker at the limit, a lighter segment for the amount being
 * typed, and the numbers in words beside it.
 */
import { duration, localAndUtc, nextUtcMidnight } from "./time";

export interface MeterProps {
  token: string;
  limit: number;
  spent: number;
  typed?: number;
  now: number | null;
}

export function meterState(limit: number, spent: number, typed = 0) {
  const left = Math.max(0, limit - spent);
  const over = typed > left;
  const scale = Math.max(limit, spent + typed, 1e-18);
  return { left, over, overBy: Math.max(0, typed - left), scale };
}

const fmt = (n: number) => (Number.isInteger(n) ? n.toString() : n.toLocaleString("en-GB", { maximumFractionDigits: 6 }));

export function LimitMeter({ token, limit, spent, typed = 0, now }: MeterProps) {
  const { left, over, overBy, scale } = meterState(limit, spent, typed);
  const w = (x: number) => `${Math.min(100, (x / scale) * 100)}%`;
  const reset = now === null ? null : nextUtcMidnight(now);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold">{token}</span>
        <span className="num text-sm text-sub">
          {fmt(spent)} of {fmt(limit)} used today
        </span>
      </div>
      <div className="relative mt-2 h-3 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: w(Math.min(spent, scale)) }} />
        {typed > 0 && (
          <div
            className={`absolute inset-y-0 ${over ? "bg-bad" : "bg-field"}`}
            style={{ left: w(spent), width: w(typed) }}
          />
        )}
        <div className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `calc(${w(limit)} - 1px)` }} />
      </div>
      <p className="mt-2 text-sm text-sub">
        {limit === 0 ? (
          "No everyday sends: every send needs a big send."
        ) : spent >= limit && typed === 0 ? (
          "Limit reached. Bigger or further sends today need a big send."
        ) : typed > 0 ? (
          over ? (
            <span className="font-medium text-bad">
              Over by <span className="num">{fmt(overBy)}</span> {token}. This needs a big send.
            </span>
          ) : (
            <>
              <span className="num">{fmt(left - typed)}</span> {token} left after this send.
            </>
          )
        ) : (
          <>
            <span className="num">{fmt(left)}</span> {token} left today.
          </>
        )}
        {reset !== null && now !== null && (
          <>
            {" "}
            Resets at 00:00 UTC ({localAndUtc(reset, now).split(" (")[0]} your time, in <span className="num">{duration(reset - now)}</span>).
          </>
        )}
      </p>
    </div>
  );
}
