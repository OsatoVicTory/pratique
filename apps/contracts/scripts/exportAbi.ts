/**
 * Writes the factory and vault ABIs, the factory address, the fUSD address and
 * the deployment block into the web app.
 *   pnpm export:abi
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = "ignition/deployments/chain-9800";
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const factoryAbi = read("artifacts/contracts/vault/PratiqueFactory.sol/PratiqueFactory.json").abi;
const vaultAbi = read("artifacts/contracts/vault/PratiqueVault.sol/PratiqueVault.json").abi;
const addressFile = `${dir}/deployed_addresses.json`;
const factory = existsSync(addressFile) ? (read(addressFile) as Record<string, string>)["PratiqueModule#PratiqueFactory"] : undefined;
if (!factory) throw new Error(`No PratiqueFactory address in ${addressFile}: deploy first (pnpm run deploy).`);
const fusd = (read("ignition/parameters.json") as { PratiqueModule: { fusd: string } }).PratiqueModule.fusd;
const block = /"blockNumber":(\d+)/.exec(readFileSync(`${dir}/journal.jsonl`, "utf8"))?.[1];
if (!block) throw new Error("No deployment block in the Ignition journal.");

const out = "../web/src/chain/generated";
mkdirSync(out, { recursive: true });
writeFileSync(
  `${out}/contracts.ts`,
  `// Written by apps/contracts/scripts/exportAbi.ts. Do not edit.\n` +
    `export const FACTORY_ADDRESS = "${factory}" as const;\n` +
    `/** The fUSD ERC-20 (6 decimals) the vaults accept besides QOR. */\n` +
    `export const FUSD_ADDRESS = "${fusd}" as const;\n` +
    `/** The block the factory was deployed in; event reads start here. */\n` +
    `export const DEPLOY_BLOCK = ${block}n;\n` +
    `export const factoryAbi = ${JSON.stringify(factoryAbi, null, 2)} as const;\n` +
    `export const vaultAbi = ${JSON.stringify(vaultAbi, null, 2)} as const;\n`,
);
console.log(`PratiqueFactory ${factory} written to ${out}/contracts.ts`);
