/**
 * Demo attacker: someone who copied the vault owner's everyday (secp256k1)
 * key, acting inside the scoped EVM window the owner opened for the vault.
 * Every attempt should be refused; each result is printed in plain English.
 *
 *   ATTACK_PRIVATE_KEY=0x… pnpm attack <vault> <look-alike address> <attacker's own address>
 *
 * Testnet only. The key is read from the environment and never printed.
 */
import { createPublicClient, createWalletClient, defineChain, http, parseEther, toHex, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const EVM_RPC = process.env.QORE_EVM_RPC ?? "https://evm-testnet.qore.host";
const chain = defineChain({
  id: 9800,
  name: "QoreChain testnet",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [EVM_RPC] } },
});
const QOR: Address = "0x0000000000000000000000000000000000000000";
const vaultAbi = [
  { type: "function", name: "requestAdd", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "string" }, { type: "uint256" }, { type: "uint64" }, { type: "bytes" }], outputs: [] },
  { type: "function", name: "send", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "address" }, { type: "uint256" }], outputs: [] },
  { type: "function", name: "requestRaise", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }, { type: "uint256" }, { type: "uint64" }, { type: "bytes" }], outputs: [] },
  { type: "error", name: "BadSignature", inputs: [] },
  { type: "error", name: "UnknownDest", inputs: [] },
  { type: "error", name: "OwnerKeyChanged", inputs: [] },
  { type: "error", name: "NotHigher", inputs: [] },
] as const;

const EXPLAIN: Record<string, string> = {
  BadSignature: "refused: the approval isn't from the vault's post-quantum key",
  UnknownDest: "refused: that address isn't on the vault's approved list",
  OwnerKeyChanged: "refused: the approval isn't from the vault's pinned post-quantum key",
  NotHigher: "refused: not a higher limit",
};

function reason(err: unknown): string {
  let e = err as { data?: { errorName?: string }; cause?: unknown; shortMessage?: string; details?: string } | undefined;
  for (let i = 0; e && i < 8; i++) {
    if (e.data?.errorName) return EXPLAIN[e.data.errorName] ?? `refused by the vault (${e.data.errorName})`;
    if (e.details && /window|not allowed|authori[sz]/i.test(e.details)) return `refused by the chain: ${e.details}`;
    e = e.cause as typeof e;
  }
  const msg = (err as { shortMessage?: string; message?: string })?.shortMessage ?? String(err);
  return `refused: ${msg.split("\n")[0]}`;
}

async function main(): Promise<void> {
  const key = process.env.ATTACK_PRIVATE_KEY as Hex | undefined;
  const [vault, lookalike, own] = process.argv.slice(2) as Address[];
  if (!key || !vault || !lookalike || !own) {
    throw new Error("Usage: ATTACK_PRIVATE_KEY=0x… pnpm attack <vault> <look-alike> <attacker's own address>");
  }
  const account = privateKeyToAccount(key);
  const pub = createPublicClient({ chain, transport: http(EVM_RPC) });
  const wallet = createWalletClient({ chain, transport: http(EVM_RPC), account });
  const expiry = (await pub.getBlock()).timestamp + 600n;
  const randomSig = toHex(crypto.getRandomValues(new Uint8Array(4627)));

  const attempts: [string, () => Promise<unknown>][] = [
    ["Add the attacker's address with a made-up post-quantum signature", () =>
      pub.simulateContract({ address: vault, abi: vaultAbi, functionName: "requestAdd", args: [own, "mine", 1n, expiry, randomSig], account })],
    ["Send 0.5 QOR to a look-alike of the approved address", () =>
      pub.simulateContract({ address: vault, abi: vaultAbi, functionName: "send", args: [QOR, lookalike, parseEther("0.5")], account })],
    ["Raise the daily limit to 1,000 QOR with a made-up signature", () =>
      pub.simulateContract({ address: vault, abi: vaultAbi, functionName: "requestRaise", args: [QOR, parseEther("1000"), 2n, expiry, randomSig], account })],
    ["Move 0.1 QOR from the owner's account straight to the attacker, outside the vault", () =>
      wallet.sendTransaction({ to: own, value: parseEther("0.1") })],
  ];
  for (const [what, run] of attempts) {
    try {
      const res = await run();
      console.log(`${what}: NOT refused (${typeof res === "string" ? res : "simulation passed"})`);
    } catch (err) {
      console.log(`${what}: ${reason(err)}`);
    }
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
