import { useState } from "react";
import { isAddress, parseEther, parseUnits, type Address } from "viem";
import { usePublicClient } from "wagmi";

import { useSession, useWrite } from "../../app/Layout";
import { FUSD_ADDRESS, vaultAbi } from "../../chain/generated/contracts";
import { Notice } from "../../ui/Notice";
import { signLarge } from "./largeText";

const QOR: Address = "0x0000000000000000000000000000000000000000";

export function SendPage() {
  const { vault, native, connectNative, run, busy } = useSession();
  const publicClient = usePublicClient();
  const write = useWrite();
  const [token, setToken] = useState<Address>(QOR);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");

  if (!vault) return <Notice>Create your vault first.</Notice>;
  const units = () => (token === QOR ? parseEther(amount) : parseUnits(amount, 6));

  async function send(): Promise<string> {
    if (!isAddress(to)) throw new Error("Enter the full 0x address.");
    return `Sent (transaction ${await write(vault!, vaultAbi, "send", [token, to, units()])}).`;
  }

  async function sendLarge(): Promise<string> {
    if (!isAddress(to)) throw new Error("Enter the full 0x address.");
    if (!publicClient) throw new Error("Connect QoreX on the EVM side first.");
    const signer = native ?? (await connectNative());
    if (!signer) throw new Error("Connect QoreX first.");
    const value = units();
    const { nonce, expiry, sig } = await signLarge(signer, vault!, to, token, value, (await publicClient.getBlock()).timestamp);
    return `Big send done (transaction ${await write(vault!, vaultAbi, "sendLarge", [token, to, value, nonce, expiry, sig])}).`;
  }

  return (
    <section>
      <h1>Send</h1>
      <div className="card">
        <label htmlFor="token">Token</label>
        <select id="token" value={token} onChange={(e) => setToken(e.target.value as Address)}>
          <option value={QOR}>QOR</option>
          <option value={FUSD_ADDRESS}>fUSD</option>
        </select>
        <label htmlFor="to">To (an active destination)</label>
        <input id="to" value={to} spellCheck={false} onChange={(e) => setTo(e.target.value.trim())} />
        <label htmlFor="amount">Amount</label>
        <input id="amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <div className="row" style={{ marginTop: 12 }}>
          <button disabled={busy || !amount} onClick={() => void run(send)}>
            Send within today's limit
          </button>
          <button className="secondary" disabled={busy || !amount} onClick={() => void run(sendLarge)}>
            Big send (approve in QoreX)
          </button>
        </div>
        <p className="muted">Everyday sends use your everyday key; a big send skips the daily limit but needs your post-quantum approval for this exact amount.</p>
      </div>
    </section>
  );
}
