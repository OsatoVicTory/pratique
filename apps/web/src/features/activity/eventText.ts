/** Plain-English wording for each vault event. */
import { formatEther, formatUnits } from "viem";

export type EventKind = "sent" | "requested" | "cancelled" | "limit" | "key" | "deposit";

export interface EventText {
  kind: EventKind;
  title: string;
  /** The address the event is about, shown in full. */
  address?: string;
}

const QOR = "0x0000000000000000000000000000000000000000";

export function amountText(token: string, amount: bigint): string {
  return token.toLowerCase() === QOR ? `${formatEther(amount)} QOR` : `${formatUnits(amount, 6)} fUSD`;
}

export function describeEvent(name: string, args: Record<string, unknown>, labelOf: (a: string) => string | undefined, when: (unix: number) => string): EventText {
  const a = (k: string) => args[k] as string;
  const n = (k: string) => args[k] as bigint;
  const named = (addr: string) => (labelOf(addr) ? ` to ${labelOf(addr)}` : "");
  switch (name) {
    case "Sent":
      return { kind: "sent", title: `Sent ${amountText(a("token"), n("amount"))}${named(a("dest"))}`, address: a("dest") };
    case "SentLarge":
      return { kind: "sent", title: `Big send (post-quantum approval): ${amountText(a("token"), n("amount"))}${named(a("dest"))}`, address: a("dest") };
    case "AddRequested":
      return { kind: "requested", title: `Address requested: ${a("label")} — usable from ${when(Number(n("activeAt")))}`, address: a("dest") };
    case "AddCancelled":
      return { kind: "cancelled", title: `Address cancelled${labelOf(a("dest")) ? `: ${labelOf(a("dest"))}` : ""}`, address: a("dest") };
    case "LimitLowered":
      return { kind: "limit", title: `Limit lowered: ${amountText(a("token"), n("value"))} per day` };
    case "RaiseRequested":
      return { kind: "limit", title: `Raise requested: ${amountText(a("token"), n("value"))} per day — can apply from ${when(Number(n("activeAt")))}` };
    case "LimitRaised":
      return { kind: "limit", title: `Limit raised: ${amountText(a("token"), n("value"))} per day` };
    case "Deposited":
      return { kind: "deposit", title: `Deposit of ${formatEther(n("amount"))} QOR from`, address: a("from") };
    case "RepinRequested":
      return { kind: "key", title: `Key re-pin requested — takes effect ${when(Number(n("activeAt")))}` };
    case "RepinCancelled":
      return { kind: "key", title: "Key re-pin cancelled" };
    case "KeyRepinned":
      return { kind: "key", title: "Post-quantum key re-pinned" };
    default:
      return { kind: "key", title: name };
  }
}
