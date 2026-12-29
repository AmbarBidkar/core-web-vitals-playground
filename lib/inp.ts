export interface Timing {
  /** When the browser received the input. */
  input: number;
  handlerStart: number;
  handlerEnd: number;
  /** Just after the next frame was produced. */
  painted: number;
}
export interface Latency { inputDelay: number; processing: number; presentation: number; total: number }

/** The three parts of an interaction, which add up to its latency. */
export function latency({ input, handlerStart, handlerEnd, painted }: Timing): Latency {
  // Coarsened clocks can put the event a hair after the handler.
  const from = Math.min(input, handlerStart);
  return {
    inputDelay: handlerStart - from,
    processing: handlerEnd - handlerStart,
    presentation: painted - handlerEnd,
    total: painted - from,
  };
}

/** INP is the worst interaction, forgiving one outlier per 50. */
export function interactionToNextPaint(totals: number[]): number | null {
  if (totals.length === 0) return null;
  const worstFirst = [...totals].sort((a, b) => b - a);
  return worstFirst[Math.floor(totals.length / 50)]!;
}

/** Keeps the main thread busy, standing in for real work of a known length. */
export function burn(ms: number, now: () => number = () => performance.now()): void {
  const end = now() + ms;
  while (now() < end);
}

/**
 * Continues in a new task, so waiting input and rendering can go first.
 * Not scheduler.yield(): Chrome resumes that ahead of rendering, and with
 * back-to-back slices frames were measured 100 ms apart instead of 17.
 */
const yieldToMain = () => new Promise<void>((resolve) => setTimeout(resolve));

/** The same amount of work as `burn(ms)`, handing the thread back after every slice. */
export async function burnInSlices(ms: number, signal: AbortSignal, sliceMs = 8, pause = yieldToMain): Promise<void> {
  for (let left = ms; left > 0; left -= sliceMs) {
    await pause();
    if (signal.aborted) return;
    burn(Math.min(left, sliceMs));
  }
}

/** Calls back in the first task after the next frame. */
export function afterNextPaint(callback: (time: number) => void): void {
  requestAnimationFrame(() => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      callback(performance.now());
    };
    port2.postMessage(null);
  });
}
