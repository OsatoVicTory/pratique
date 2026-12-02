import { describe, expect, it } from "vitest";

import { factoryAbi, vaultAbi } from "../src/chain/generated/contracts";
import { CONTRACT_MESSAGES, refusalMessage } from "../src/ui/refusals";
import { QorexError } from "../src/wallet/qorexBridge";

const contractError = (errorName: string, args: unknown[] = []) => ({ shortMessage: "reverted", cause: { cause: { data: { errorName, args } } } });

describe("refusal messages", () => {
  it("cover every custom error of the vault and the factory", () => {
    const names = [...vaultAbi, ...factoryAbi].filter((x) => x.type === "error").map((x) => (x as { name: string }).name);
    for (const name of names) expect(CONTRACT_MESSAGES[name], name).toBeTruthy();
  });

  it("use the flow's wording", () => {
    expect(refusalMessage(contractError("UnknownDest"))).toBe(
      "This address isn't on your approved list. Add it first; it becomes active after the waiting period.",
    );
    expect(refusalMessage(contractError("StillPending", [1796190367n]))).toMatch(/^This address becomes active at \d\d:\d\d UTC\.$/);
    expect(refusalMessage(contractError("OverDailyLimit", [0n]))).toMatch(/over today's limit.*big send/);
    expect(refusalMessage(contractError("BadSignature"))).toBe("This approval isn't from your vault's post-quantum key.");
    expect(refusalMessage(contractError("Expired"))).toBe("This approval has expired. Sign it again.");
    expect(refusalMessage(contractError("OwnerKeyChanged"))).toMatch(/^Your post-quantum key changed since this vault was set up/);
    expect(refusalMessage(new QorexError("declined", "x"))).toBe("You declined in QoreX. Nothing was sent.");
  });

  it("explains a missing window and hides raw errors", () => {
    expect(refusalMessage({ details: "the EVM authorisation window for qor1x does not admit this transaction" })).toBe(
      "Open a window for your vault in QoreX first.",
    );
    expect(refusalMessage(new Error("0xdeadbeef"))).toBe("Something went wrong. Nothing was sent. Try again.");
  });
});
