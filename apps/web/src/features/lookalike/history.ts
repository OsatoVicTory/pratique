/**
 * Addresses this browser has seen the owner use, kept in local storage so new
 * destinations can be compared with them. Storage can be missing or blocked;
 * the history is then empty and the on-chain list is still checked.
 */

const KEY = "pratique.knownAddresses";
const MAX = 200;

export function knownAddresses(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): string[] {
  try {
    const raw = storage?.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string" && /^0x[0-9a-fA-F]{40}$/.test(x)) : [];
  } catch {
    return [];
  }
}

export function rememberAddress(address: string, storage: Pick<Storage, "getItem" | "setItem"> | undefined = globalThis.localStorage): void {
  try {
    const list = knownAddresses(storage).filter((a) => a.toLowerCase() !== address.toLowerCase());
    storage?.setItem(KEY, JSON.stringify([address, ...list].slice(0, MAX)));
  } catch {
    // Storage unavailable: nothing to remember.
  }
}
