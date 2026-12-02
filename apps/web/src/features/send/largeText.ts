/** Builds and signs the big-send intent for an exact token, destination and amount. */
import { signText } from "../../wallet/qorexBridge";
import { EVM_CHAIN_ID, SIGNATURE_LIFETIME_SECONDS, largeText, randomNonce } from "../../wallet/intentText";

export async function signLarge(signer: string, vault: string, dest: string, token: string, amount: bigint, chainTime: bigint) {
  const nonce = randomNonce();
  const expiry = chainTime + SIGNATURE_LIFETIME_SECONDS;
  const sig = await signText(signer, largeText({ chainId: EVM_CHAIN_ID, vault, dest, token, amount, nonce, expiry }));
  return { nonce, expiry, sig };
}
