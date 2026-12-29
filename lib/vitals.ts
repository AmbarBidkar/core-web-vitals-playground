export type Metric = "cls" | "lcp" | "inp";
export type Rating = "good" | "needs-improvement" | "poor";

/** Google's published limits: at or under `good` is good, over `poor` is poor. */
export const LIMITS: Record<Metric, { good: number; poor: number }> = {
  cls: { good: 0.1, poor: 0.25 },
  lcp: { good: 2500, poor: 4000 },
  inp: { good: 200, poor: 500 },
};

export function rate(metric: Metric, value: number): Rating {
  const { good, poor } = LIMITS[metric];
  return value <= good ? "good" : value <= poor ? "needs-improvement" : "poor";
}

export const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

export function format(metric: Metric, value: number): string {
  if (metric === "cls") return value.toFixed(3);
  return metric === "lcp" ? seconds(value) : `${Math.round(value)} ms`;
}
