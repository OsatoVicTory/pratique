/**
 * Every error the app can meet, mapped to one plain-English sentence.
 * Contract errors arrive as viem errors carrying the custom error's name and arguments.
 */
import { QorexError } from "../wallet/qorexBridge";

const time = (unix: bigint) => new Date(Number(unix) * 1000).toISOString().slice(11, 16);

export const CONTRACT_MESSAGES: Record<string, string | ((args: readonly unknown[]) => string)> = {
  NotOwner: "Only the vault's owner can do that.",
  UnknownDest: "This address isn't on your approved list. Add it first; it becomes active after the waiting period.",
  StillPending: (a) => `This address becomes active at ${time(a[0] as bigint)} UTC.`,
  AlreadyAdded: "This address is already on your list.",
  BadDest: "You can't send to that address.",
  OverDailyLimit: "That's over today's limit. Use a big send, which needs your post-quantum approval.",
  BadToken: "The vault holds QOR and fUSD only.",
  NonceUsed: "This approval was already used. Sign it again.",
  Expired: "This approval has expired. Sign it again.",
  ExpiryTooFar: "This approval has expired. Sign it again.",
  NothingPending: "There's nothing waiting to cancel or apply.",
  TooEarly: (a) => `This takes effect at ${time(a[0] as bigint)} UTC.`,
  OwnerKeyChanged: "Your post-quantum key changed since this vault was set up. Re-pin it; the new key works after the waiting period.",
  SameKey: "Your post-quantum key hasn't changed; nothing to re-pin.",
  TextTooLong: "The label must be 1 to 64 bytes.",
  NotLower: "A new lower limit must be below the current one.",
  NotHigher: "A raise must be above the current limit.",
  TransferFailed: "The transfer failed. Nothing was sent.",
  VaultExists: "You already have a vault.",
  BadDelay: "The waiting period must be between 1 minute and 30 days.",
  BadSignature: "This approval isn't from your vault's post-quantum key.",
  BadSignatureLength: "This approval isn't from your vault's post-quantum key.",
  TextTooLarge: "This approval can't be signed.",
  ReservedPrefix: "This approval can't be signed.",
  KeyNotRegistered: "Your account has no post-quantum key yet. Send one transaction from QoreX first.",
  PossessionNotProven: "Your post-quantum key wasn't registered with proof of possession, so it can't protect a vault.",
  UnsupportedAlgorithm: "Your post-quantum key isn't ML-DSA-87.",
  PrecompileInactive: "The post-quantum check isn't available on this network, so nothing was done.",
  PrecompileCallFailed: "The post-quantum check failed on the network, so nothing was done.",
};

const QOREX: Record<QorexError["kind"], string> = {
  missing: "Install QoreX to continue. It holds your post-quantum key.",
  outdated: "Update QoreX: this version can't do that yet.",
  declined: "You declined in QoreX. Nothing was sent.",
  refused: "QoreX wouldn't do this from a website.",
  failed: "QoreX couldn't finish. Try again.",
  badSignature: "QoreX didn't return a post-quantum signature. Update QoreX and try again.",
};

function decoded(err: unknown): { errorName: string; args: readonly unknown[] } | undefined {
  let e = err as { data?: { errorName?: string; args?: readonly unknown[] }; cause?: unknown } | undefined;
  for (let i = 0; e && i < 8; i++) {
    if (e.data?.errorName) return { errorName: e.data.errorName, args: e.data.args ?? [] };
    e = e.cause as typeof e;
  }
  return undefined;
}

export function refusalMessage(err: unknown): string {
  if (err instanceof QorexError) return QOREX[err.kind];
  const d = decoded(err);
  if (d && CONTRACT_MESSAGES[d.errorName]) {
    const m = CONTRACT_MESSAGES[d.errorName];
    return typeof m === "function" ? m(d.args) : m;
  }
  const msg = (err as { shortMessage?: string; details?: string; message?: string })?.details ?? (err as Error)?.message ?? "";
  if (/window/i.test(msg)) return "Open a window for your vault in QoreX first.";
  if (/user rejected|denied|4001/i.test(msg)) return QOREX.declined;
  if (/insufficient funds/i.test(msg)) return "This account doesn't have enough QOR for the fee.";
  return "Something went wrong. Nothing was sent. Try again.";
}
