import { CircleCheck, CircleX, Info } from "lucide-react";
import type { ReactNode } from "react";

export type NoticeKind = "info" | "success" | "error";

const STYLE: Record<NoticeKind, string> = {
  info: "border-line bg-white text-ink",
  success: "border-ok/30 bg-ok-tint text-ok",
  error: "border-bad/30 bg-bad-tint text-bad",
};

/** A plain-English status or refusal message, with an icon and words, never colour alone. */
export function Notice({ kind = "info", children }: { kind?: NoticeKind; children: ReactNode }) {
  const Icon = kind === "success" ? CircleCheck : kind === "error" ? CircleX : Info;
  return (
    <div className={`fade-in flex items-start gap-3 rounded-panel border px-4 py-3 text-[15px] ${STYLE[kind]}`} role={kind === "error" ? "alert" : "status"}>
      <Icon aria-hidden size={18} className="mt-0.5 shrink-0" />
      <p className="m-0 min-w-0 [overflow-wrap:anywhere]">{children}</p>
    </div>
  );
}
