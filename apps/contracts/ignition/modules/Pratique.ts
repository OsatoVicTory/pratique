import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Deploys PratiqueFactory with the fUSD token the vaults accept besides QOR.
 * On QoreChain the deployer needs a registered ML-DSA-87 key and a live EVM
 * authorisation window first (pnpm window register, then open).
 */
export default buildModule("PratiqueModule", (m) => {
  const fusd = m.getParameter<string>("fusd");
  const factory = m.contract("PratiqueFactory", [fusd]);
  return { factory };
});
