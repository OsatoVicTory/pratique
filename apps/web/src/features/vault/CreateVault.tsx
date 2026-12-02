import { useState } from "react";
import { parseEther, parseUnits } from "viem";

import { useSession, useWrite } from "../../app/Layout";
import { FACTORY_ADDRESS, factoryAbi } from "../../chain/generated/contracts";

const DELAYS = [
  { label: "5 minutes (demo)", seconds: 300n },
  { label: "1 hour", seconds: 3600n },
  { label: "24 hours (recommended)", seconds: 86_400n },
];

export function CreateVault() {
  const { run, busy, reloadVault } = useSession();
  const write = useWrite();
  const [delay, setDelay] = useState(DELAYS[2].seconds);
  const [qor, setQor] = useState("1");
  const [fusd, setFusd] = useState("50");

  return (
    <div className="card">
      <h2>Create your vault</h2>
      <p className="muted">
        Your account needs a post-quantum key (QoreX registers it with your first transaction). The vault pins it: every new
        destination, big send and higher limit must be approved with it.
      </p>
      <label htmlFor="delay">Waiting period for new destinations and higher limits</label>
      <select id="delay" value={delay.toString()} onChange={(e) => setDelay(BigInt(e.target.value))}>
        {DELAYS.map((d) => (
          <option key={d.label} value={d.seconds.toString()}>
            {d.label}
          </option>
        ))}
      </select>
      <label htmlFor="qor">Daily limit, QOR</label>
      <input id="qor" inputMode="decimal" value={qor} onChange={(e) => setQor(e.target.value)} />
      <label htmlFor="fusd">Daily limit, fUSD</label>
      <input id="fusd" inputMode="decimal" value={fusd} onChange={(e) => setFusd(e.target.value)} />
      <p>
        <button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const hash = await write(FACTORY_ADDRESS, factoryAbi, "createVault", [delay, parseEther(qor), parseUnits(fusd, 6)]);
              reloadVault();
              return `Your vault is created (transaction ${hash}).`;
            })
          }
        >
          Create with QoreX
        </button>
      </p>
    </div>
  );
}
