# Audit

Pratique's contracts go through QoreChain's QCAI Contract Auditor in two stages, both with the **Ethereum (EVM/Solidity)** setting. The reports are kept as dated PDFs in [`docs/audit/`](audit/).

| Stage | Date | Report | Score / risk |
|---|---|---|---|
| 1 | _pending_ | `docs/audit/stage-1.pdf` | _pending_ |
| 2 | _pending_ | `docs/audit/stage-2.pdf` | _pending_ |

On EVM settings QCAI shows “Not scored” for quantum readiness; the post-quantum design is explained below instead.

## What is audited

Pasted in this order, as one source: `contracts/guard/PqcPrecompiles.sol`, `contracts/guard/OwnerKeyCheck.sol`, `contracts/guard/IntentText.sol`, `contracts/vault/PratiqueVault.sol`, `contracts/vault/PratiqueFactory.sol`. Test-only stubs under `contracts/test-support/` are never deployed and are not part of the audit.

## Stage 1 findings and what was done

| # | Finding | Severity | Done | Where |
|---|---|---|---|---|
| — | _filled in after Stage 1_ | | fixed / regression test / false positive (with reason) | |

## Every post-quantum precompile call

| Call | Where | What it protects | Tests |
|---|---|---|---|
| `pqcKeyStatus(owner)` at `0x…0a02` | `OwnerKeyCheck.currentKey`, from `PratiqueFactory.createVault` | Pins the owner's ML-DSA-87 key hash when the vault is created; refuses an unregistered key, another algorithm, or a key registered without proof of possession (otherwise anyone could register someone else's public key). | `PratiqueFactory.test.ts`; `OwnerKeyCheck.test.ts` |
| `pqcKeyStatus(owner)` | `OwnerKeyCheck.check`, from every approval | Reads the owner's current key for the signature check; the vault then requires its hash to equal the pinned one (`OwnerKeyChanged`). | `PratiqueVault.test.ts` (“key rotation”) |
| `pqcKeyStatus(owner)` | `PratiqueVault.requestRepin` / `applyRepin` | Re-pinning to a rotated key: the new key must be registered and proven, different from the pinned one, and still current when the delay ends. | `PratiqueVault.test.ts` (re-pin, cancel) |
| `pqcVerify(pubkey, signature, "qorechain-msg-v1|qorechain-diana|" + text)` at `0x…0a01` | `OwnerKeyCheck.check`, from `requestAdd`, `sendLarge`, `requestRaise` | The owner's ML-DSA-87 approval of the exact action: destination, token, amount or limit, nonce and expiry. | `OwnerKeyCheck.test.ts`; `PratiqueVault.test.ts` (forged, other address, other amount, replay, expiry) |

Every call is a `staticcall` that **fails closed**: a revert gives `PrecompileCallFailed`, and the empty answer of a precompile that isn't active gives `PrecompileInactive` (`test/failClosed.test.ts`). The signature length (4,627 bytes), the text size (1–4,096 bytes) and the reserved `qorechain-` prefix are checked before any call.
