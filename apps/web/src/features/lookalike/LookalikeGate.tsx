import { TriangleAlert } from "lucide-react";

import { compareChars } from "./match";

/**
 * One address in groups of four, with differing characters marked in red and
 * by a caret beneath, and the matching start (3) and end (4) underlined.
 */
export function ComparedAddress({ address, other, mark }: { address: string; other: string; mark: boolean }) {
  const body = address.replace(/^0x/i, "");
  const { same } = compareChars(address, other);
  const groups: { ch: string; i: number }[][] = [];
  Array.from(body).forEach((ch, i) => {
    const g = Math.floor((i + 2) / 4);
    (groups[g] ??= []).push({ ch, i });
  });
  return (
    <div className="addr text-[15px] leading-relaxed">
      <div className="grid w-max grid-cols-6 gap-x-2.5 gap-y-2">
        {groups.map((g, gi) => (
          <span key={gi} className="inline-flex flex-col">
            <span className="inline-flex">
              {gi === 0 && <span className="text-sub">0x</span>}
              {g.map(({ ch, i }) => {
                const end = i < 3 || i >= body.length - 4;
                const differs = mark && !same[i];
                return (
                  <span
                    key={i}
                    className={differs ? "bg-bad text-white" : end ? "font-semibold underline decoration-2 underline-offset-4" : ""}
                  >
                    {ch}
                  </span>
                );
              })}
            </span>
            {mark && (
              <span aria-hidden className="inline-flex text-xs leading-none text-bad">
                {gi === 0 && <span className="invisible">0x</span>}
                {g.map(({ ch, i }) => (
                  <span key={i} className={same[i] ? "invisible" : ""}>
                    {same[i] ? ch : "^"}
                  </span>
                ))}
              </span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The new address lined up against a known one it imitates. */
export function LookalikeStrip({ candidate, known, knownCaption }: { candidate: string; known: string; knownCaption: string }) {
  const { differing } = compareChars(candidate, known);
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 text-sm font-semibold text-warn">You entered</p>
        <ComparedAddress address={candidate} other={known} mark />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">{knownCaption}</p>
        <ComparedAddress address={known} other={candidate} mark={false} />
        <p className="mt-1 text-xs text-sub">Underlined: the same first 3 and last 4 characters.</p>
      </div>
      <p className="text-[15px]">
        Same first 3 and last 4 characters, but <strong className="num">{differing}</strong> of 40 characters are different.
      </p>
    </div>
  );
}

/** Blocks a look-alike destination until the owner confirms they checked every character. */
export function LookalikeGate({
  candidate,
  imitates,
  labelOf,
  confirmed,
  onConfirm,
  onReject,
}: {
  candidate: string;
  imitates: string[];
  labelOf: (address: string) => string;
  confirmed: boolean;
  onConfirm: (v: boolean) => void;
  onReject: () => void;
}) {
  if (imitates.length === 0) return null;
  return (
    <div className="fade-in mt-5 rounded-panel border-2 border-warn-line bg-warn-tint p-5" role="alert">
      <p className="flex items-start gap-2 font-semibold text-warn">
        <TriangleAlert aria-hidden size={20} className="mt-0.5 shrink-0" />
        This address looks like one you know but is different. Check every character.
      </p>
      <div className="mt-4 space-y-6 rounded-[12px] bg-white p-4">
        {imitates.map((k) => (
          <LookalikeStrip key={k} candidate={candidate} known={k} knownCaption={labelOf(k)} />
        ))}
      </div>
      <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-medium">
        <input type="checkbox" className="size-5 accent-ink" checked={confirmed} onChange={(e) => onConfirm(e.target.checked)} />I have checked the full address
      </label>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {/* eslint-disable-next-line jsx-a11y/no-autofocus -- the safe choice takes focus first */}
        <button type="button" autoFocus className="btn btn-primary w-full sm:w-auto" onClick={onReject}>
          Don't add this address
        </button>
        <p className="self-center text-sm text-sub sm:ml-2">
          {confirmed ? "You can continue with this new address below." : "Continuing stays off until you tick the box."}
        </p>
      </div>
      <p className="mt-4 text-sm text-sub">
        We compare with your approved addresses and the ones this browser has seen. A new browser only knows your approved list.
      </p>
    </div>
  );
}
