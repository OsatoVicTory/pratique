/**
 * The exact texts a vault owner signs in QoreX. `IntentText.sol` builds the
 * same bytes; both are tested against the shared vectors.
 */

export const EVM_CHAIN_ID = 9800n;

function addr(a: string): string {
  if (!/^0x[0-9a-fA-F]{40}$/.test(a)) throw new Error(`Not an address: ${a}`);
  return a.toLowerCase();
}

function dec(n: bigint): string {
  if (n < 0n) throw new Error("Numbers in signed texts are never negative");
  return n.toString(10);
}

const head = (action: string, chainId: bigint, vault: string) => ["pratique-v1", action, dec(chainId), addr(vault)];

/** `pratique-v1|add|<chainId>|<vault>|<dest>|<nonce>|<expiry>` */
export function addText(a: { chainId: bigint; vault: string; dest: string; nonce: bigint; expiry: bigint }): string {
  return [...head("add", a.chainId, a.vault), addr(a.dest), dec(a.nonce), dec(a.expiry)].join("|");
}

/** `pratique-v1|large|<chainId>|<vault>|<dest>|<token>|<amount>|<nonce>|<expiry>` */
export function largeText(a: {
  chainId: bigint;
  vault: string;
  dest: string;
  token: string;
  amount: bigint;
  nonce: bigint;
  expiry: bigint;
}): string {
  return [...head("large", a.chainId, a.vault), addr(a.dest), addr(a.token), dec(a.amount), dec(a.nonce), dec(a.expiry)].join("|");
}

/** `pratique-v1|raise|<chainId>|<vault>|<token>|<limit>|<nonce>|<expiry>` */
export function raiseText(a: { chainId: bigint; vault: string; token: string; limit: bigint; nonce: bigint; expiry: bigint }): string {
  return [...head("raise", a.chainId, a.vault), addr(a.token), dec(a.limit), dec(a.nonce), dec(a.expiry)].join("|");
}

export function randomNonce(): bigint {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return BigInt(`0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`);
}

/** Signed intents stay valid for 10 minutes; the vault allows at most an hour. */
export const SIGNATURE_LIFETIME_SECONDS = 600n;
