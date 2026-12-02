/** Builds and signs the raise-limit intent. */
import { signText } from "../../wallet/qorexBridge";
import { EVM_CHAIN_ID, SIGNATURE_LIFETIME_SECONDS, raiseText, randomNonce } from "../../wallet/intentText";

export async function signRaise(signer: string, vault: string, token: string, limit: bigint, chainTime: bigint) {
  const nonce = randomNonce();
  const expiry = chainTime + SIGNATURE_LIFETIME_SECONDS;
  const sig = await signText(signer, raiseText({ chainId: EVM_CHAIN_ID, vault, token, limit, nonce, expiry }));
  return { nonce, expiry, sig };
}
