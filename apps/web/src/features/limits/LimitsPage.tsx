import { useState } from "react";
import { parseEther, parseUnits, type Address } from "viem";
import { usePublicClient } from "wagmi";

import { useSession, useWrite } from "../../app/Layout";
import { FUSD_ADDRESS, vaultAbi } from "../../chain/generated/contracts";
import { Notice } from "../../ui/Notice";
import { signRaise } from "./raiseText";

const QOR: Address = "0x0000000000000000000000000000000000000000";

export function LimitsPage() {
  const { vault, native, connectNative, run, busy } = useSession();
  const publicClient = usePublicClient();
  const write = useWrite();
  const [token, setToken] = useState<Address>(QOR);
  const [value, setValue] = useState("");

  if (!vault) return <Notice>Create your vault first.</Notice>;
  const units = () => (token === QOR ? parseEther(value) : parseUnits(value, 6));

  async function raise(): Promise<string> {
    if (!publicClient) throw new Error("Connect QoreX on the EVM side first.");
    const signer = native ?? (await connectNative());
    if (!signer) throw new Error("Connect QoreX first.");
    const limit = units();
    const { nonce, expiry, sig } = await signRaise(signer, vault!, token, limit, (await publicClient.getBlock()).timestamp);
    return `Raise requested; apply it after the waiting period (transaction ${await write(vault!, vaultAbi, "requestRaise", [token, limit, nonce, expiry, sig])}).`;
  }

  return (
    <section>
      <h1>Daily limits</h1>
      <div className="card">
        <label htmlFor="token">Token</label>
        <select id="token" value={token} onChange={(e) => setToken(e.target.value as Address)}>
          <option value={QOR}>QOR</option>
          <option value={FUSD_ADDRESS}>fUSD</option>
        </select>
        <label htmlFor="value">New daily limit</label>
        <input id="value" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
        <div className="row" style={{ marginTop: 12 }}>
          <button disabled={busy || !value} onClick={() => void run(async () => `Limit lowered (transaction ${await write(vault, vaultAbi, "lowerLimit", [token, units()])}).`)}>
            Lower now
          </button>
          <button className="secondary" disabled={busy || !value} onClick={() => void run(raise)}>
            Request a raise (approve in QoreX)
          </button>
          <button className="secondary" disabled={busy} onClick={() => void run(async () => `Raise applied (transaction ${await write(vault, vaultAbi, "applyRaise", [token])}).`)}>
            Apply a waiting raise
          </button>
        </div>
        <p className="muted">Lowering is instant and needs only your everyday key. Raising needs your post-quantum approval and waits out the waiting period.</p>
      </div>
    </section>
  );
}
