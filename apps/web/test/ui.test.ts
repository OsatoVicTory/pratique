import { describe, expect, it } from "vitest";

import { describeEvent } from "../src/features/activity/eventText";
import { compareChars } from "../src/features/lookalike/match";
import { meterState } from "../src/ui/LimitMeter";

const EXCHANGE = "0x781227E1eC34D0F0D853c112A7E91Bbf323FB2A7";
const LOOKALIKE = "0x78199e5853aB47674fca38891E508226a9A6B2a7";

describe("look-alike comparison", () => {
  it("counts every differing character (33 of 40 for the recorded pair)", () => {
    const { same, differing } = compareChars(LOOKALIKE, EXCHANGE);
    expect(same).toHaveLength(40);
    expect(differing).toBe(33);
    expect(same.slice(0, 3)).toEqual([true, true, true]);
    expect(same.slice(-4)).toEqual([true, true, true, true]);
  });
});

describe("limit meter", () => {
  it("shows what is left and when an amount goes over", () => {
    expect(meterState(1, 0.5, 0.3)).toMatchObject({ left: 0.5, over: false });
    const m = meterState(1, 0.5, 0.8);
    expect(m.over).toBe(true);
    expect(m.overBy).toBeCloseTo(0.3);
  });
  it("copes with a limit lowered below today's spend", () => {
    expect(meterState(1, 2, 0)).toMatchObject({ left: 0, over: false });
    expect(meterState(1, 2, 0.1).over).toBe(true);
  });
});

describe("activity wording", () => {
  const none = () => undefined;
  const when = (u: number) => `t${u}`;
  it("describes sends in plain words with the destination's label", () => {
    const e = describeEvent("Sent", { token: "0x0000000000000000000000000000000000000000", dest: EXCHANGE, amount: 500000000000000000n }, () => "My exchange", when);
    expect(e.title).toBe("Sent 0.5 QOR to My exchange");
    expect(e.address).toBe(EXCHANGE);
  });
  it("names big sends and fUSD amounts", () => {
    const e = describeEvent("SentLarge", { token: "0x97143B771D34ddb9130b807b135Ae675A5a963CA", dest: EXCHANGE, amount: 25000000n }, none, when);
    expect(e.title).toBe("Big send (post-quantum approval): 25 fUSD");
  });
});
