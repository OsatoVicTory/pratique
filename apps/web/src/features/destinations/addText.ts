/** Builds and signs the add-destination intent. */
import { signText } from "../../wallet/qorexBridge";
import { EVM_CHAIN_ID, SIGNATURE_LIFETIME_SECONDS, addText, randomNonce } from "../../wallet/intentText";

export async function signAdd(signer: string, vault: string, dest: string, chainTime: bigint) {
  const nonce = randomNonce();
  const expiry = chainTime + SIGNATURE_LIFETIME_SECONDS;
  const sig = await signText(signer, addText({ chainId: EVM_CHAIN_ID, vault, dest, nonce, expiry }));
  return { nonce, expiry, sig };
}
