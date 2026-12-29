/**
 * A small deterministic page-load model. It is not a browser: it exists so that
 * one change at a time has a visible, repeatable effect on the waterfall.
 */

export interface LcpFixes {
  /** Hero is eager with fetchpriority="high" instead of loading="lazy". */
  hero: boolean;
  /** app.js uses `defer` instead of blocking the parser. */
  defer: boolean;
  /** The web font uses font-display: swap instead of block. */
  swap: boolean;
  /** The hero file is a sensible size and format. */
  resize: boolean;
}
export const NO_FIXES: LcpFixes = { hero: false, defer: false, swap: false, resize: false };

export type ResourceId = "html" | "css" | "js" | "font" | "hero";

export interface Row {
  id: ResourceId;
  label: string;
  kb: number;
  /** Request sent, first byte received, last byte received. Milliseconds. */
  requested: number;
  firstByte: number;
  done: number;
  /** When a script runs. */
  run?: [start: number, end: number];
}
export interface Load {
  rows: Row[];
  /** First moment the browser may paint anything. */
  renderStart: number;
  textAt: number;
  heroAt: number;
  fcp: number;
  lcp: number;
}

/** Roughly Lighthouse's "Slow 4G": 150 ms round trips and 1.6 Mbps. */
const ROUND_TRIP = 150;
const KB_PER_MS = 0.2;
const SERVER_WAIT = 600;
const SCRIPT_RUN = 250;
const FONT_BLOCK_LIMIT = 3000;
/** How much more bandwidth a high priority download gets than a low one. */
const HIGH = 8;
const LOW = 1;

export function simulateLoad(fixes: LcpFixes): Load {
  const files: Record<ResourceId, { label: string; kb: number; weight: number }> = {
    html: { label: "HTML", kb: 20, weight: HIGH },
    css: { label: "styles.css", kb: 30, weight: HIGH },
    js: { label: "app.js", kb: 180, weight: fixes.defer ? LOW : HIGH },
    font: { label: "font.woff2", kb: 40, weight: HIGH },
    hero: { label: fixes.resize ? "hero.avif" : "hero.jpg", kb: fixes.resize ? 90 : 480, weight: HIGH },
  };
  const ids = Object.keys(files) as ResourceId[];
  const requested: Partial<Record<ResourceId, number>> = { html: 0 };
  const done: Partial<Record<ResourceId, number>> = {};
  const left = Object.fromEntries(ids.map((id) => [id, files[id].kb])) as Record<ResourceId, number>;
  const firstByte = (id: ResourceId) => requested[id]! + (id === "html" ? SERVER_WAIT : ROUND_TRIP);
  let runStart: number | undefined;
  let renderStart: number | undefined;

  for (let t = 0; ids.some((id) => done[id] === undefined); t++) {
    // The preload scanner finds files named in the HTML as soon as it arrives.
    if (t === SERVER_WAIT) {
      requested.css = requested.js = t;
      if (fixes.hero) requested.hero = t;
    }
    // Scripts wait for styles, and a deferred one also waits for the whole document.
    if (runStart === undefined && done.js !== undefined && done.css !== undefined && done.html !== undefined) runStart = t;
    const scriptClear = fixes.defer || (runStart !== undefined && t >= runStart + SCRIPT_RUN);
    if (renderStart === undefined && done.html !== undefined && done.css !== undefined && scriptClear) {
      // Fonts and lazy images are only found once there is a layout.
      renderStart = t;
      requested.font = t;
      requested.hero ??= t;
    }
    const active = ids.filter((id) => requested[id] !== undefined && done[id] === undefined && t >= firstByte(id));
    const total = active.reduce((sum, id) => sum + files[id].weight, 0);
    for (const id of active) {
      left[id] -= (KB_PER_MS * files[id].weight) / total;
      if (left[id] <= 1e-9) done[id] = t + 1;
    }
  }

  // Everything has finished downloading, so layout has happened. A deferred script can still be waiting to run.
  const start = renderStart!;
  const run = runStart ?? done.js!;
  const textAt = fixes.swap ? start : Math.max(start, Math.min(done.font!, start + FONT_BLOCK_LIMIT));
  const heroAt = Math.max(start, done.hero!);
  return {
    rows: ids.map((id) => ({
      id,
      label: files[id].label,
      kb: files[id].kb,
      requested: requested[id]!,
      firstByte: firstByte(id),
      done: done[id]!,
      ...(id === "js" && { run: [run, run + SCRIPT_RUN] as [number, number] }),
    })),
    renderStart: start,
    textAt,
    heroAt,
    fcp: Math.min(textAt, heroAt),
    // The hero is the largest element in the first screen, so it decides LCP.
    lcp: heroAt,
  };
}
