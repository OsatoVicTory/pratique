import { describe, expect, it } from "vitest";

import { chainNowAt } from "../src/chain/chainTime";
import { duration, nextUtcMidnight, period, progress, utcClock } from "../src/ui/time";

describe("time helpers", () => {
  it("formats durations and waiting periods in words", () => {
    expect(duration(252)).toBe("4 min 12 s");
    expect(duration(11_100)).toBe("3 h 05 min");
    expect(duration(-5)).toBe("0 s");
    expect(period(300)).toBe("5 minutes");
    expect(period(86_400)).toBe("24 hours");
    expect(period(3600)).toBe("1 hour");
  });
  it("clamps progress between 0 and 1 and never fakes it", () => {
    expect(progress(100, 200, 50)).toBe(0);
    expect(progress(100, 200, 150)).toBe(0.5);
    expect(progress(100, 200, 999)).toBe(1);
  });
  it("finds the UTC day reset and prints UTC clock times", () => {
    expect(nextUtcMidnight(1_796_225_298)).toBe(1_796_256_000);
    expect(utcClock(1_796_189_770)).toBe("05:36");
  });
  it("advances chain time with the local clock between block reads", () => {
    expect(chainNowAt(1000, 5_000, 12_000)).toBe(1007);
    expect(chainNowAt(1000, 5_000, 1_000)).toBe(1000);
  });
});
