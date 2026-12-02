import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";
import { hexToString, parseEther, type Address, type Hex } from "viem";

import { installPrecompiles, pqKey } from "../support/pqSigner.js";

const QOR: Address = "0x0000000000000000000000000000000000000000";
const DELAY = 300;

describe("PratiqueVault", async () => {
  const conn = await network.create();
  const { viem, networkHelpers } = conn;
  const pq = await installPrecompiles(conn);
  const [, owner, exchange, attacker, other] = await viem.getWalletClients();
  const ownerKey = pqKey(41);
  await pq.register(owner.account.address, ownerKey);
  const publicClient = await viem.getPublicClient();
  const now = async () => BigInt(await networkHelpers.time.latest());
  let nonce = 1000n;

  async function setup() {
    const token = await viem.deployContract("TestToken");
    const factory = await viem.deployContract("PratiqueFactory", [token.address]);
    await factory.write.createVault([BigInt(DELAY), parseEther("1"), 50_000_000n], { account: owner.account });
    const vault = await viem.getContractAt("PratiqueVault", await factory.read.vaultOf([owner.account.address]));
    await owner.sendTransaction({ to: vault.address, value: parseEther("3") });
    await token.write.mint([vault.address, 100_000_000n]);
    return { vault, token };
  }
  type Vault = Awaited<ReturnType<typeof setup>>["vault"];

  async function addArgs(vault: Vault, to: Address, opts: { key?: typeof ownerKey; expiry?: bigint } = {}) {
    const n = nonce++;
    const expiry = opts.expiry ?? (await now()) + 600n;
    const text = hexToString(await vault.read.addText([to, n, expiry]));
    return [to, "My exchange", n, expiry, await pq.sign(opts.key ?? ownerKey, text)] as const;
  }

  async function addActive(vault: Vault, to: Address) {
    await vault.write.requestAdd(await addArgs(vault, to), { account: owner.account });
    await networkHelpers.time.increase(DELAY);
  }

  it("adds a destination with the owner's approval; it becomes active after the delay", async () => {
    const { vault } = await setup();
    await vault.write.requestAdd(await addArgs(vault, exchange.account.address), { account: owner.account });
    await viem.assertions.revertWithCustomError(
      vault.write.send([QOR, exchange.account.address, parseEther("0.5")], { account: owner.account }),
      vault,
      "StillPending",
    );
    await networkHelpers.time.increase(DELAY);
    const before = await publicClient.getBalance({ address: exchange.account.address });
    await vault.write.send([QOR, exchange.account.address, parseEther("0.5")], { account: owner.account });
    assert.equal((await publicClient.getBalance({ address: exchange.account.address })) - before, parseEther("0.5"));
  });

  it("refuses unknown destinations, others' calls and other tokens", async () => {
    const { vault } = await setup();
    await viem.assertions.revertWithCustomError(vault.write.send([QOR, other.account.address, 1n], { account: owner.account }), vault, "UnknownDest");
    await viem.assertions.revertWithCustomError(vault.write.send([QOR, other.account.address, 1n], { account: attacker.account }), vault, "NotOwner");
    await addActive(vault, exchange.account.address);
    await viem.assertions.revertWithCustomError(vault.write.send([other.account.address, exchange.account.address, 1n], { account: owner.account }), vault, "BadToken");
  });

  it("refuses an add signed by another key, for another address, or replayed", async () => {
    const { vault } = await setup();
    const forged = await addArgs(vault, exchange.account.address, { key: pqKey(42) });
    await viem.assertions.revertWithCustomError(vault.write.requestAdd(forged, { account: owner.account }), vault, "BadSignature");
    const good = await addArgs(vault, exchange.account.address);
    await viem.assertions.revertWithCustomError(
      vault.write.requestAdd([attacker.account.address, good[1], good[2], good[3], good[4]], { account: owner.account }),
      vault,
      "BadSignature",
    );
    await vault.write.requestAdd(good, { account: owner.account });
    await vault.write.cancelAdd([exchange.account.address], { account: owner.account });
    await viem.assertions.revertWithCustomError(vault.write.requestAdd(good, { account: owner.account }), vault, "NonceUsed");
  });

  it("refuses expired and long-lived approvals and over-long labels", async () => {
    const { vault } = await setup();
    const expired = await addArgs(vault, exchange.account.address, { expiry: (await now()) + 5n });
    await networkHelpers.time.increase(30);
    await viem.assertions.revertWithCustomError(vault.write.requestAdd(expired, { account: owner.account }), vault, "Expired");
    const far = await addArgs(vault, exchange.account.address, { expiry: (await now()) + 7200n });
    await viem.assertions.revertWithCustomError(vault.write.requestAdd(far, { account: owner.account }), vault, "ExpiryTooFar");
    const [to, , n, e, s] = await addArgs(vault, exchange.account.address);
    await viem.assertions.revertWithCustomError(vault.write.requestAdd([to, "x".repeat(65), n, e, s], { account: owner.account }), vault, "TextTooLong");
  });

  it("cancels a pending destination with the everyday key, but not an active one", async () => {
    const { vault } = await setup();
    await vault.write.requestAdd(await addArgs(vault, exchange.account.address), { account: owner.account });
    await vault.write.cancelAdd([exchange.account.address], { account: owner.account });
    await networkHelpers.time.increase(DELAY);
    await viem.assertions.revertWithCustomError(vault.write.send([QOR, exchange.account.address, 1n], { account: owner.account }), vault, "UnknownDest");
    await addActive(vault, exchange.account.address);
    await viem.assertions.revertWithCustomError(vault.write.cancelAdd([exchange.account.address], { account: owner.account }), vault, "NothingPending");
  });

  it("enforces the daily limit per token and resets it the next UTC day", async () => {
    const { vault, token } = await setup();
    await addActive(vault, exchange.account.address);
    await vault.write.send([QOR, exchange.account.address, parseEther("0.6")], { account: owner.account });
    await viem.assertions.revertWithCustomError(vault.write.send([QOR, exchange.account.address, parseEther("0.5")], { account: owner.account }), vault, "OverDailyLimit");
    await vault.write.send([token.address, exchange.account.address, 50_000_000n], { account: owner.account });
    assert.equal(await token.read.balanceOf([exchange.account.address]), 50_000_000n);
    await viem.assertions.revertWithCustomError(vault.write.send([token.address, exchange.account.address, 1n], { account: owner.account }), vault, "OverDailyLimit");
    await networkHelpers.time.increase(86_400);
    await vault.write.send([QOR, exchange.account.address, parseEther("0.5")], { account: owner.account });
  });

  it("makes a big send only with an approval for that exact token, destination and amount", async () => {
    const { vault } = await setup();
    await addActive(vault, exchange.account.address);
    const n = nonce++;
    const expiry = (await now()) + 600n;
    const amount = parseEther("1.5");
    const sig = await pq.sign(ownerKey, hexToString(await vault.read.largeText([QOR, exchange.account.address, amount, n, expiry])));
    await viem.assertions.revertWithCustomError(
      vault.write.sendLarge([QOR, exchange.account.address, amount + 1n, n, expiry, sig], { account: owner.account }),
      vault,
      "BadSignature",
    );
    await vault.write.sendLarge([QOR, exchange.account.address, amount, n, expiry, sig], { account: owner.account });
    await viem.assertions.revertWithCustomError(
      vault.write.sendLarge([QOR, exchange.account.address, amount, n, expiry, sig], { account: owner.account }),
      vault,
      "NonceUsed",
    );
  });

  it("lowers a limit at once and raises it only with approval after the delay", async () => {
    const { vault } = await setup();
    await vault.write.lowerLimit([QOR, parseEther("0.5")], { account: owner.account });
    assert.equal(await vault.read.dailyLimit([QOR]), parseEther("0.5"));
    await viem.assertions.revertWithCustomError(vault.write.lowerLimit([QOR, parseEther("2")], { account: owner.account }), vault, "NotLower");
    const n = nonce++;
    const expiry = (await now()) + 600n;
    const value = parseEther("2");
    const sig = await pq.sign(ownerKey, hexToString(await vault.read.raiseText([QOR, value, n, expiry])));
    await vault.write.requestRaise([QOR, value, n, expiry, sig], { account: owner.account });
    await viem.assertions.revertWithCustomError(vault.write.applyRaise([QOR], { account: owner.account }), vault, "TooEarly");
    await networkHelpers.time.increase(DELAY);
    await vault.write.applyRaise([QOR], { account: owner.account });
    assert.equal(await vault.read.dailyLimit([QOR]), value);
  });

  it("refuses approvals after a key rotation until the vault is re-pinned after the delay", async () => {
    const { vault } = await setup();
    await addActive(vault, exchange.account.address);
    const rotated = pqKey(43);
    await pq.register(owner.account.address, rotated);
    await viem.assertions.revertWithCustomError(
      vault.write.requestAdd(await addArgs(vault, other.account.address, { key: rotated }), { account: owner.account }),
      vault,
      "OwnerKeyChanged",
    );
    await vault.write.send([QOR, exchange.account.address, 1n], { account: owner.account });
    await vault.write.requestRepin({ account: owner.account });
    await viem.assertions.revertWithCustomError(vault.write.applyRepin({ account: owner.account }), vault, "TooEarly");
    await networkHelpers.time.increase(DELAY);
    await vault.write.applyRepin({ account: owner.account });
    await vault.write.requestAdd(await addArgs(vault, other.account.address, { key: rotated }), { account: owner.account });
    await viem.assertions.revertWithCustomError(vault.write.requestRepin({ account: owner.account }), vault, "SameKey");
    await pq.register(owner.account.address, ownerKey);
  });

  it("lets the owner cancel a re-pin", async () => {
    const { vault } = await setup();
    await pq.register(owner.account.address, pqKey(44));
    await vault.write.requestRepin({ account: owner.account });
    await vault.write.cancelRepin({ account: owner.account });
    await viem.assertions.revertWithCustomError(vault.write.applyRepin({ account: owner.account }), vault, "NothingPending");
    await pq.register(owner.account.address, ownerKey);
  });

  it("emits Sent with the destination and amount", async () => {
    const { vault } = await setup();
    await addActive(vault, exchange.account.address);
    await viem.assertions.emitWithArgs(
      vault.write.send([QOR, exchange.account.address, 7n], { account: owner.account }),
      vault,
      "Sent",
      [QOR, exchange.account.address as Hex, 7n],
    );
  });
});
