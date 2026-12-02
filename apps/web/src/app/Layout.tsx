import { ConnectButton } from "@rainbow-me/rainbowkit";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";

import { FACTORY_ADDRESS, factoryAbi } from "../chain/generated/contracts";
import { connectNative } from "../wallet/qorexBridge";
import { Notice } from "../ui/Notice";
import { refusalMessage } from "../ui/refusals";

const ZERO = "0x0000000000000000000000000000000000000000";

interface Session {
  /** The QoreX native-lane account (qor1…), which signs approvals. */
  native: string | null;
  connectNative: () => Promise<string | null>;
  /** The connected owner's vault, or null when they have none yet. */
  vault: `0x${string}` | null;
  reloadVault: () => void;
  /** Runs a contract write and reports the result in plain English. */
  run: (what: () => Promise<string>) => Promise<boolean>;
  busy: boolean;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error("useSession outside Layout");
  return s;
}

/** Simulates, sends and waits for a contract call; refusals arrive before the wallet opens. */
export function useWrite() {
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  return async (address: `0x${string}`, abi: readonly unknown[], functionName: string, args: readonly unknown[]): Promise<string> => {
    if (!publicClient || !walletClient) throw new Error("Connect QoreX on the EVM side first.");
    const { request } = await publicClient.simulateContract({ address, abi, functionName, args, account: walletClient.account } as never);
    const hash = await walletClient.writeContract(request as never);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error("The transaction failed.");
    return hash;
  };
}

export function Layout() {
  const publicClient = usePublicClient();
  const { address } = useAccount();
  const [native, setNative] = useState<string | null>(null);
  const [vault, setVault] = useState<`0x${string}` | null>(null);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!publicClient || !address) return setVault(null);
    publicClient
      .readContract({ address: FACTORY_ADDRESS, abi: factoryAbi, functionName: "vaultOf", args: [address] })
      .then((v) => setVault(v === ZERO ? null : v))
      .catch(() => setVault(null));
  }, [publicClient, address, tick]);

  const doConnect = useCallback(async () => {
    try {
      const a = await connectNative();
      setNative(a);
      return a;
    } catch (err) {
      setMessage({ kind: "error", text: refusalMessage(err) });
      return null;
    }
  }, []);

  const run = useCallback(async (what: () => Promise<string>) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage({ kind: "success", text: await what() });
      setTick((t) => t + 1);
      return true;
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error && /^(Connect|Tick|Enter)/.test(err.message) ? err.message : refusalMessage(err) });
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return (
    <SessionContext.Provider value={{ native, connectNative: doConnect, vault, reloadVault: () => setTick((t) => t + 1), run, busy }}>
      <header className="top">
        <strong>Pratique</strong>
        <nav>
          <NavLink to="/" end>
            Vault
          </NavLink>
          <NavLink to="/destinations">Destinations</NavLink>
          <NavLink to="/send">Send</NavLink>
          <NavLink to="/limits">Limits</NavLink>
          <NavLink to="/activity">Activity</NavLink>
        </nav>
        <ConnectButton chainStatus="icon" showBalance={false} />
      </header>
      <main>
        <p className="muted">QoreChain testnet. New destinations, big sends and higher limits need your post-quantum approval in QoreX.</p>
        {message && <Notice kind={message.kind}>{message.text}</Notice>}
        <Outlet key={tick} />
      </main>
    </SessionContext.Provider>
  );
}
