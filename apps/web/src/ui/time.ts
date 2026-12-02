/**
 * Times as people read them: local time first, UTC in brackets, and
 * durations in words. All inputs are chain seconds (unix time).
 */

const pad = (n: number) => n.toString().padStart(2, "0");

/** "14:05" in UTC. */
export function utcClock(unix: number): string {
  const d = new Date(unix * 1000);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "15:05 (14:05 UTC)", with the local date first when it isn't today. */
export function localAndUtc(unix: number, nowUnix: number = Date.now() / 1000): string {
  const d = new Date(unix * 1000);
  const today = new Date(nowUnix * 1000).toDateString() === d.toDateString();
  const local = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const day = today ? "" : `${d.getDate()} ${d.toLocaleString("en-GB", { month: "short" })}, `;
  return `${day}${local} (${utcClock(unix)} UTC)`;
}

/** "4 min 12 s", "3 h 05 min", "2 days 4 h"; never negative. */
export function duration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${pad(s % 60)} s`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ${pad(Math.floor((s % 3600) / 60))} min`;
  const days = Math.floor(s / 86_400);
  return `${days} day${days === 1 ? "" : "s"} ${Math.floor((s % 86_400) / 3600)} h`;
}

/** A waiting period in plain words: "5 minutes", "24 hours". */
export function period(seconds: number): string {
  if (seconds % 86_400 === 0 && seconds >= 86_400 * 2) return `${seconds / 86_400} days`;
  if (seconds % 3600 === 0) return `${seconds / 3600} hour${seconds === 3600 ? "" : "s"}`;
  if (seconds % 60 === 0) return `${seconds / 60} minute${seconds === 60 ? "" : "s"}`;
  return `${seconds} seconds`;
}

/** Progress from `start` to `end` at `now`, clamped to 0–1. */
export function progress(start: number, end: number, now: number): number {
  if (end <= start) return 1;
  return Math.min(1, Math.max(0, (now - start) / (end - start)));
}

/** Start of the next UTC day, which is when daily limits reset. */
export function nextUtcMidnight(unix: number): number {
  return (Math.floor(unix / 86_400) + 1) * 86_400;
}
