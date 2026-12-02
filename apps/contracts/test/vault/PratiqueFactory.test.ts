import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";
import { bytesToHex, getAddress, keccak256, parseEther } from "viem";

import { installPrecompiles, pqKey } from "../support/pqSigner.js";

describe("PratiqueFactory", async () => {
  const conn = await network.create();
  const { viem } = conn;
  const pq = await installPrecompiles(conn);
  const [, alice, bob, carol] = await viem.getWalletClients();
  const token = await viem.deployContract("TestToken");
  const factory = await viem.deployContract("PratiqueFactory", [token.address]);

  it("creates one vault per owner and pins the owner's key hash", async () => {
    const key = pqKey(31);
    await pq.register(alice.account.address, key);
    await factory.write.createVault([300n, parseEther("1"), 50_000_000n], { account: alice.account });
    const vaultAddr = await factory.read.vaultOf([alice.account.address]);
    const vault = await viem.getContractAt("PratiqueVault", vaultAddr);
    assert.equal(getAddress(await vault.read.owner()), getAddress(alice.account.address));
    assert.equal(await vault.read.ownerKeyHash(), keccak256(bytesToHex(key.publicKey)));
    assert.equal(await vault.read.dailyLimit(["0x0000000000000000000000000000000000000000"]), parseEther("1"));
    assert.equal(await vault.read.dailyLimit([token.address]), 50_000_000n);
    await viem.assertions.revertWithCustomError(
      factory.write.createVault([300n, 1n, 1n], { account: alice.account }),
      factory,
      "VaultExists",
    );
  });

  it("refuses owners without a possession-proven key", async () => {
    await viem.assertions.revertWithCustomError(factory.write.createVault([300n, 1n, 1n], { account: bob.account }), factory, "KeyNotRegistered");
    await pq.register(carol.account.address, pqKey(32), { proven: false });
    await viem.assertions.revertWithCustomError(factory.write.createVault([300n, 1n, 1n], { account: carol.account }), factory, "PossessionNotProven");
  });

  it("refuses a delay outside 60 seconds to 30 days", async () => {
    await pq.register(bob.account.address, pqKey(33));
    await viem.assertions.revertWithCustomError(factory.write.createVault([59n, 1n, 1n], { account: bob.account }), factory, "BadDelay");
    await viem.assertions.revertWithCustomError(factory.write.createVault([2_592_001n, 1n, 1n], { account: bob.account }), factory, "BadDelay");
  });
});
