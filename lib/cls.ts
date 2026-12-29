/** Layout shift scoring, following the Layout Instability spec: https://wicg.github.io/layout-instability/ */

export interface Rect { x: number; y: number; width: number; height: number }
export interface Size { width: number; height: number }
export interface Move { id: string; from: Rect; to: Rect }
export interface Shift { score: number; impact: number; distance: number; moves: Move[] }

/** Browsers ignore boxes that move less than this. */
const MIN_MOVE_PX = 3;

function clip(r: Rect, view: Size): Rect {
  const x = Math.max(0, r.x);
  const y = Math.max(0, r.y);
  return {
    x,
    y,
    width: Math.max(0, Math.min(view.width, r.x + r.width) - x),
    height: Math.max(0, Math.min(view.height, r.y + r.height) - y),
  };
}

const hasArea = (r: Rect) => r.width > 0 && r.height > 0;

/** Area covered by the rectangles together, counting overlaps once. */
export function unionArea(rects: Rect[]): number {
  const xs = [...new Set(rects.flatMap((r) => [r.x, r.x + r.width]))].sort((a, b) => a - b);
  let area = 0;
  for (let i = 1; i < xs.length; i++) {
    const left = xs[i - 1]!;
    const right = xs[i]!;
    const spans = rects.filter((r) => r.x <= left && r.x + r.width >= right).sort((a, b) => a.y - b.y);
    let covered = 0;
    let bottom = -Infinity;
    for (const s of spans) {
      covered += Math.max(0, s.y + s.height - Math.max(bottom, s.y));
      bottom = Math.max(bottom, s.y + s.height);
    }
    area += covered * (right - left);
  }
  return area;
}

/**
 * Scores one layout change. Only boxes present both before and after can shift:
 * something new appearing is free, what it pushes away is not.
 * Returns null when nothing visible moved.
 */
export function scoreShift(before: Map<string, Rect>, after: Map<string, Rect>, view: Size): Shift | null {
  const moves: Move[] = [];
  const touched: Rect[] = [];
  let farthest = 0;
  for (const [id, a] of before) {
    const b = after.get(id);
    if (!b || !hasArea(a) || !hasArea(b)) continue;
    const move = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    if (move < MIN_MOVE_PX) continue;
    const visible = [clip(a, view), clip(b, view)].filter(hasArea);
    if (visible.length === 0) continue;
    moves.push({ id, from: a, to: b });
    touched.push(...visible);
    farthest = Math.max(farthest, move);
  }
  if (moves.length === 0) return null;
  const impact = unionArea(touched) / (view.width * view.height);
  const distance = Math.min(1, farthest / Math.max(view.width, view.height));
  return { score: impact * distance, impact, distance, moves };
}

/**
 * CLS is the worst burst of shifts, not the lifetime total. A burst ends after
 * a second without shifts, or once it is five seconds long.
 */
export function cumulativeScore(shifts: { time: number; score: number }[]): number {
  let worst = 0;
  let sum = 0;
  let first = -Infinity;
  let last = -Infinity;
  for (const { time, score } of shifts) {
    if (time - last >= 1000 || time - first >= 5000) {
      sum = 0;
      first = time;
    }
    sum += score;
    last = time;
    worst = Math.max(worst, sum);
  }
  return worst;
}
