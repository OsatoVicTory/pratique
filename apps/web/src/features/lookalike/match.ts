/**
 * Address-poisoning look-alikes: the same first 3 and last 4 hex characters
 * as an address you know, but a different address. Attackers grind addresses
 * that match exactly the characters wallets show.
 */

function hex(a: string): string {
  return a.toLowerCase().replace(/^0x/, "");
}

export function isLookalike(candidate: string, known: string): boolean {
  const c = hex(candidate);
  const k = hex(known);
  if (c === k) return false;
  return c.slice(0, 3) === k.slice(0, 3) && c.slice(-4) === k.slice(-4);
}

/** Every known address the candidate imitates. */
export function lookalikesOf(candidate: string, known: readonly string[]): string[] {
  return known.filter((k) => isLookalike(candidate, k));
}

/** Per-character comparison of two addresses (after `0x`, any letter case), for the side-by-side strip. */
export function compareChars(candidate: string, known: string): { same: boolean[]; differing: number } {
  const c = hex(candidate);
  const k = hex(known);
  const same = Array.from(c, (ch, i) => ch === k[i]);
  return { same, differing: same.filter((s) => !s).length };
}
