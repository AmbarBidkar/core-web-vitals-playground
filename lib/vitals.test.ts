import { describe, expect, it, vi } from "vitest";
import { cumulativeScore, scoreShift, unionArea } from "./cls";
import type { Rect } from "./cls";
import { burnInSlices, interactionToNextPaint, latency } from "./inp";
import { NO_FIXES, simulateLoad } from "./lcp";
import type { LcpFixes } from "./lcp";
import { format, rate } from "./vitals";

const box = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });
const view = { width: 100, height: 200 };
const shift = (a: Record<string, Rect>, b: Record<string, Rect>) => scoreShift(new Map(Object.entries(a)), new Map(Object.entries(b)), view);

describe("ratings", () => {
  it("treats the limits as inclusive", () => {
    expect([0.1, 0.101, 0.25, 0.251].map((v) => rate("cls", v))).toEqual(["good", "needs-improvement", "needs-improvement", "poor"]);
    expect([2500, 4000, 4001].map((v) => rate("lcp", v))).toEqual(["good", "needs-improvement", "poor"]);
    expect([200, 500, 501].map((v) => rate("inp", v))).toEqual(["good", "needs-improvement", "poor"]);
  });
  it("formats each metric in its own unit", () => {
    expect([format("cls", 0.12345), format("lcp", 2345), format("inp", 87.6)]).toEqual(["0.123", "2.35 s", "88 ms"]);
  });
});

describe("layout shift", () => {
  it("counts overlaps once", () => {
    expect(unionArea([box(0, 0, 10, 10), box(5, 5, 10, 10)])).toBe(175);
    expect(unionArea([box(0, 0, 10, 10), box(2, 2, 3, 3)])).toBe(100);
    expect(unionArea([box(0, 0, 10, 10), box(20, 0, 10, 10)])).toBe(200);
    expect(unionArea([])).toBe(0);
  });
  it("matches the worked example on web.dev", () => {
    // Half the screen moves down by a quarter of it: 0.75 x 0.25.
    expect(shift({ a: box(0, 0, 100, 100) }, { a: box(0, 50, 100, 100) })).toMatchObject({ impact: 0.75, distance: 0.25, score: 0.1875 });
  });
  it("ignores new boxes, growth in place and tiny moves", () => {
    expect(shift({}, { ad: box(0, 0, 100, 50) })).toBeNull();
    expect(shift({ a: box(0, 0, 100, 10) }, { a: box(0, 0, 100, 90) })).toBeNull();
    expect(shift({ a: box(0, 0, 100, 10) }, { a: box(0, 2.9, 100, 10) })).toBeNull();
  });
  it("ignores what happens below the fold, and clips what crosses it", () => {
    expect(shift({ a: box(0, 210, 100, 50) }, { a: box(0, 260, 100, 50) })).toBeNull();
    expect(shift({ a: box(0, 150, 100, 50) }, { a: box(0, 200, 100, 50) })).toMatchObject({ impact: 0.25, distance: 0.25 });
  });
  it("uses the worst burst, not the total", () => {
    expect(cumulativeScore([])).toBe(0);
    expect(cumulativeScore([{ time: 0, score: 0.1 }, { time: 900, score: 0.1 }, { time: 1900, score: 0.15 }])).toBeCloseTo(0.2);
    const steady = Array.from({ length: 12 }, (_, i) => ({ time: i * 500, score: 0.01 }));
    expect(cumulativeScore(steady)).toBeCloseTo(0.1);
  });
});

describe("load model", () => {
  const all = Array.from({ length: 16 }, (_, n): LcpFixes => ({ hero: !!(n & 1), defer: !!(n & 2), swap: !!(n & 4), resize: !!(n & 8) }));

  it("goes from poor to good", () => {
    expect(rate("lcp", simulateLoad(NO_FIXES).lcp)).toBe("poor");
    expect(rate("lcp", simulateLoad(all[15]!).lcp)).toBe("good");
  });
  it("never gets slower when the hero is fixed", () => {
    for (const fixes of all) {
      for (const key of ["hero", "resize"] as const) {
        expect(simulateLoad({ ...fixes, [key]: true }).lcp, JSON.stringify({ fixes, key })).toBeLessThanOrEqual(simulateLoad({ ...fixes, [key]: false }).lcp);
      }
    }
  });
  it("keeps every timeline in order and inside the chart", () => {
    for (const fixes of all) {
      const load = simulateLoad(fixes);
      for (const r of load.rows) {
        expect(r.requested).toBeLessThan(r.firstByte);
        expect(r.firstByte).toBeLessThan(r.done);
        // No file can beat the connection.
        expect(r.done - r.firstByte).toBeGreaterThanOrEqual(r.kb / 0.2 - 2);
        if (r.run) expect(r.run[0]).toBeGreaterThanOrEqual(r.done);
      }
      expect(load.fcp).toBeGreaterThanOrEqual(load.renderStart);
      expect(load.fcp).toBeLessThanOrEqual(load.lcp);
      expect(Math.max(...load.rows.map((r) => r.run?.[1] ?? r.done))).toBeLessThan(6000);
    }
  });
  it("lets swap show text sooner without touching LCP", () => {
    const before = simulateLoad(NO_FIXES);
    const after = simulateLoad({ ...NO_FIXES, swap: true });
    expect(after.textAt).toBeLessThan(before.textAt);
    expect(after.lcp).toBe(before.lcp);
  });
});

describe("interactions", () => {
  it("splits latency into parts that add up", () => {
    expect(latency({ input: 100, handlerStart: 130, handlerEnd: 230, painted: 240 })).toEqual({ inputDelay: 30, processing: 100, presentation: 10, total: 140 });
    expect(latency({ input: 101, handlerStart: 100, handlerEnd: 110, painted: 120 })).toEqual({ inputDelay: 0, processing: 10, presentation: 10, total: 20 });
  });
  it("forgives one outlier per 50", () => {
    expect(interactionToNextPaint([])).toBeNull();
    expect(interactionToNextPaint([40, 300, 20])).toBe(300);
    expect(interactionToNextPaint([900, ...Array(49).fill(50)])).toBe(50);
  });
  it("yields before every slice and stops when aborted", async () => {
    const pause = vi.fn(async () => {});
    await burnInSlices(20, new AbortController().signal, 8, pause);
    expect(pause).toHaveBeenCalledTimes(3);

    const stop = new AbortController();
    const stopping = vi.fn(async () => { if (stopping.mock.calls.length === 2) stop.abort(); });
    await burnInSlices(800, stop.signal, 8, stopping);
    expect(stopping).toHaveBeenCalledTimes(2);
  });
});
