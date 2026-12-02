# Pratique

**A wallet vault where a stolen everyday key can't send your money anywhere new.** Everyday sends go only to destinations you approved earlier and stay within a daily limit. Adding a destination, a big send or a higher limit needs your post-quantum (ML-DSA-87) approval in QoreX, checked on chain, and new destinations and higher limits wait out a delay you can cancel during.

Built for the QoreChain “Build Before Q-Day” fest, **Post-Quantum dApp** category. Testnet only (`qorechain-diana`, EVM chain 9800).

**Live demo:** [pratique-rho.vercel.app](https://pratique-rho.vercel.app) · **Network:** QoreChain testnet (`qorechain-diana`, EVM chain id 9800) · **Licence:** MIT

## 1. What's at stake

Address poisoning sends money to a look-alike address in a single transaction: researchers counted about 270 million attempts against 17 million victims and at least $83.8M of confirmed losses between July 2022 and June 2024, with look-alikes matching the first 3 and last 4 characters wallets show. And a classical key that leaks today, or is broken by a quantum computer later, can drain a normal wallet at once.

## 2. The design

| Piece | What it does |
|---|---|
| `PratiqueFactory` | Creates one vault per owner and **pins the owner's ML-DSA-87 key hash**, read from the `pqcKeyStatus` precompile (registered with proof of possession). |
| `PratiqueVault` | Holds QOR and fUSD. `send` (everyday key) only to active destinations, within the daily limit per token. `requestAdd`, `sendLarge` and `requestRaise` need a post-quantum approval: the vault rebuilds the signed text and checks it with `pqcVerify` against the pinned key. New destinations and raises take effect after the delay; cancelling and lowering need only the everyday key. |
| Web app | Vault, destinations (with a look-alike check against your list and history), sends, limits, activity with full addresses. |
| `scripts/attack.ts` | Plays someone who copied the owner's everyday key, inside the owner's scoped window. |
| QoreChain EVM windows | An EVM transaction needs a window, and opening one needs the ML-DSA key; the everyday window lists only the vault. |

### What the owner signs

```
pratique-v1|add|<chainId>|<vault>|<dest>|<nonce>|<expiry>
pratique-v1|large|<chainId>|<vault>|<dest>|<token>|<amount>|<nonce>|<expiry>
pratique-v1|raise|<chainId>|<vault>|<token>|<limit>|<nonce>|<expiry>
```

QoreX signs `qorechain-msg-v1|qorechain-diana|` + the text, so each approval is bound to the chain, the vault, the action, its exact amounts, a single-use nonce and an expiry at most one hour ahead.

### Security properties enforced in code

- Precompile calls fail closed (revert or empty answer refuses); keys without proof of possession are refused (`OwnerKeyCheck.sol`).
- **Key rotation:** after the owner rotates their ML-DSA key, approvals are refused (`OwnerKeyChanged`) until `requestRepin` → delay → `applyRepin` pins the new key; everyday sends to active destinations keep working, and any re-pin is public for the whole delay.
- Replay protection, expiry, label size (64 bytes), signed texts at most 4,096 bytes and never starting with `qorechain-`.
- Every check above has a test that fails when the check is removed (eight break checks).

## 3. Live on testnet

_And run._

| | |
|---|---|
| `PratiqueFactory` | `0xfBFC8354853fccd40fADb8ee8C4181E037cA1052` (`qor1l07gx4y98lxdgradhrhgcsvpuqmu5yzjywmra0`) |
| Deploy transaction | `0xde831980fec0c4df46a245d78eae7a56511fe68ba5914dc03f0d021995f73ead` (block 11,129,201) |
| Demo vault (300 s delay, 1 QOR and 50 fUSD a day) | `0xEE600316332f9934Bb401138B66504F1540CfF5A` |
| fUSD | `0x97143B771D34ddb9130b807b135Ae675A5a963CA` (6 decimals) |
| ABIs | `apps/web/src/chain/generated/contracts.ts` |

On the demo vault, from test accounts: a 3 QOR deposit; a destination approved with ML-DSA-87 (317,188 gas) and refused before its delay; after the delay a 0.5 QOR send, a refused over-limit send, and a 1.5 QOR big send with its own approval (307,186 gas); 60 fUSD deposited and 25 sent, with a refused over-limit fUSD send. The attack script, holding the owner's everyday key inside the owner's window, was refused four times: a made-up approval (`BadSignature`), a send to a computed look-alike (`UnknownDest`), a limit raise (`BadSignature`), and a transfer outside the vault (the chain's window refused it).

## 4. Run your own copy

Requirements: Node.js 22 or later, pnpm 11.

```
pnpm install
pnpm --filter contracts test
pnpm --filter web test
pnpm --filter web dev          # http://localhost:5173
```

To use the app you need QoreX on the testnet with a post-quantum key (registered with your first QoreX transaction) and an account imported from MetaMask for the EVM lane. For everyday sends from other tools, open a scoped window in QoreX that lists only your vault.

### Deploy and the attack demo

In `apps/contracts`, copy `.env.example` to `.env` with `PRIVATE_KEY` and `QORE_MNEMONIC` of a funded testnet account (never commit them), then `pnpm window register`, `pnpm window open`, `pnpm run deploy`, `pnpm check:precompiles`, `pnpm export:abi`.

```
ATTACK_PRIVATE_KEY=0x… pnpm attack <vault> <look-alike address> <attacker's own address>
```

## 5. Building blocks

```
npx create-qorechain-dapp@0.14.0 contracts --template hardhat --network testnet --package-manager pnpm --yes --no-install
npx create-qorechain-dapp@0.14.0 web --template viem-wagmi --network testnet --package-manager pnpm --yes --no-install
```

QoreChain kits: `@qorechain/sdk` and `@qorechain/evm` (accounts, windows, hybrid signing), `@qorechain/qorex-rainbowkit` (QoreX in the app), `@qorechain/pqc` (real ML-DSA-87 signatures in tests). Audit: two-stage QCAI audit, see [docs/AUDIT.md](docs/AUDIT.md).

## 6. Checks we ran

- **Contracts (34 tests + the template's 2):** `OwnerKeyCheck` rules (length, size, prefix, no key, no proof of possession, wrong algorithm, rotation, forged signature, reverting and inactive precompiles), intent texts against shared vectors, the factory (pinning, one vault per owner, delay bounds), and the vault (delays, cancel, limits per token and per UTC day, big sends for the exact amount, raises, replay, expiry, labels, re-pinning). The precompiles are replaced on Hardhat by stubs at `0x…0a01`/`0x…0a02`; the verify stub answers true only for inputs a real ML-DSA-87 verification accepted first.
- **Web (34 tests):** intent texts, the QoreX bridge with a fake provider, the look-alike rule, history and per-character comparison, refusal messages, paged log reads and destination status from chain time, time and duration wording, the daily-limit meter, activity wording.

## 7. What it doesn't do yet

- The post-quantum precompiles exist on the QoreChain testnet only.
- QOR and fUSD only; fUSD from the faucet arrives as a bank coin and must be converted to its ERC-20 form (`MsgConvertCoin`) first.
- QoreX's EVM lane signs only for accounts imported from MetaMask (coin type 60).

## 8. Sources and credits

QoreChain (`create-qorechain-dapp`, `@qorechain/sdk`, `@qorechain/evm`, `@qorechain/qorex-rainbowkit`, `@qorechain/pqc`), Hardhat, viem, wagmi, RainbowKit, React, React Router, Vite, Vitest. The look-alike rule follows Tsuchiya et al., USENIX Security 2025.

### Look

The interface is styled with Tailwind CSS (MIT, through its official Vite plugin) and uses these self-hosted fonts, bundled from Fontsource packages: Plus Jakarta Sans for headings (SIL Open Font License 1.1), Inter for text (SIL Open Font License 1.1) and JetBrains Mono for addresses (SIL Open Font License 1.1). Icons come from Lucide (ISC licence). No font or icon is loaded from a third-party server, so the page makes no requests to font hosts and needs no consent banner.

The look is adapted from “Vonics — One dose, many genes”, a reference design.

Every text and interface colour pair meets WCAG 2.2 AA. The page respects `prefers-reduced-motion`, works from 390 px wide, and is reachable by keyboard.

## 9. Licence

MIT. See [LICENSE](LICENSE).
