import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Gauge, History, ListChecks, Send, Timer, Vault } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";

import { FACTORY_ADDRESS, factoryAbi, vaultAbi } from "../chain/generated/contracts";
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
  const [demo, setDemo] = useState(false);
  const noticeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (message) noticeRef.current?.focus();
  }, [message]);

  useEffect(() => {
    if (!publicClient || !vault) return setDemo(false);
    publicClient
      .readContract({ address: vault, abi: vaultAbi, functionName: "delay" })
      .then((d) => setDemo(Number(d) <= 300))
      .catch(() => setDemo(false));
  }, [publicClient, vault]);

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
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-50 border-b border-ink/[0.06] bg-page/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 rounded-full">
            <Logo />
            <span className="font-display text-lg font-semibold tracking-tight">Pratique</span>
            <span className="hidden rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-medium text-sub sm:inline">Testnet</span>
          </Link>
          <nav aria-label="Main" className="hidden items-center rounded-full border border-ink/[0.07] bg-white/80 p-1 shadow-sm md:flex">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === "/"}
                className={({ isActive }) =>
                  `rounded-full px-3.5 py-1.5 text-[13.5px] font-medium transition-colors ${isActive ? "bg-ink text-white" : "text-ink hover:bg-ink/[0.05]"}`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="connect">
            <ConnectButton label="Connect QoreX" chainStatus={{ smallScreen: "none", largeScreen: "name" }} showBalance={false} accountStatus={{ smallScreen: "avatar", largeScreen: "full" }} />
          </div>
        </div>
      </header>
      {demo && (
        <div className="border-b border-wait/15 bg-wait-tint">
          <p className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-sm font-medium text-wait sm:px-6">
            <Timer aria-hidden size={16} /> Demo vault · 5-minute wait. New addresses and raises wait 5 minutes instead of 24 hours.
          </p>
        </div>
      )}
      <main id="main" className="mx-auto w-full max-w-6xl px-4 pt-8 pb-28 sm:px-6 md:pb-16">
        {message && (
          <div className="mb-6" ref={noticeRef} tabIndex={-1}>
            <Notice kind={message.kind}>{message.text}</Notice>
          </div>
        )}
        <Outlet key={tick} />
      </main>
      <footer className="border-t border-line bg-white/60 pb-24 md:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-sub sm:px-6 md:flex-row md:items-center md:justify-between">
          <p className="m-0">
            <strong className="font-semibold text-ink">QoreChain testnet only.</strong> No real funds. New addresses, big sends and higher limits need your post-quantum approval in QoreX.
          </p>
          <p className="m-0">Demo data is labelled where it appears · MIT licence</p>
        </div>
      </footer>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white/95 backdrop-blur md:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {NAV.map((n) => (
            <li key={n.to}>
              <NavLink
                to={n.to}
                end={n.to === "/"}
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${isActive ? "text-ink" : "text-sub"}`
                }
              >
                {({ isActive }) => (
                  <>
                    <n.Icon aria-hidden size={20} strokeWidth={isActive ? 2.4 : 1.8} />
                    {n.short}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </SessionContext.Provider>
  );
}

const NAV = [
  { to: "/", label: "Vault", short: "Vault", Icon: Vault },
  { to: "/destinations", label: "Addresses", short: "Addresses", Icon: ListChecks },
  { to: "/send", label: "Send", short: "Send", Icon: Send },
  { to: "/limits", label: "Limits", short: "Limits", Icon: Gauge },
  { to: "/activity", label: "Activity", short: "Activity", Icon: History },
];

/** The mark: an approved path through a gate, drawn in code. */
function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      <rect width="28" height="28" rx="9" fill="#111312" />
      <path d="M8 9v10M20 9v10" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M11.5 14h5m0 0-2-2m2 2-2 2" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
