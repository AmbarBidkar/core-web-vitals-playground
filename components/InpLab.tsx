"use client";

import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { afterNextPaint, burn, burnInSlices, interactionToNextPaint, latency } from "@/lib/inp";
import type { Latency } from "@/lib/inp";
import { Card, Code, Lesson, Option, Score } from "./ui";

const STRATEGIES = [
  { id: "block", name: "All at once", label: "Do all the work in the click handler", hint: "The screen cannot update until it is finished." },
  { id: "defer", name: "Paint first", label: "Paint first, then do all the work", hint: "This click feels quick. Click again right away and the second one waits." },
  { id: "slice", name: "In slices", label: "Paint first, then work in 8 ms slices", hint: "Clicks and frames get a turn between slices." },
] as const;
type Strategy = (typeof STRATEGIES)[number]["id"];

const PARTS = [
  { key: "inputDelay", name: "Waiting to start", color: "bg-one" },
  { key: "processing", name: "Click handler", color: "bg-two" },
  { key: "presentation", name: "Drawing the frame", color: "bg-three" },
] as const;

interface Click extends Latency { id: number; strategy: Strategy; input: number }
const ROWS = 5;

const CODE = `async function onAddToBasket() {
  setCount((n) => n + 1);          // 1. show the result

  for (const item of catalog) {    // 2. do the rest in pieces
    if (outOfTime()) await yieldToMain();
    updateRecommendation(item);
  }
}

let sliceStart = performance.now();
const outOfTime = () => performance.now() - sliceStart > 8;

async function yieldToMain() {
  // scheduler.yield() lets clicks in, but resumes ahead of drawing.
  await new Promise((resolve) => setTimeout(resolve));
  sliceStart = performance.now();
}`;

/** A marker moved by script on every frame, so it stops whenever the main thread does. */
function Heartbeat({ since }: { since: number }) {
  const dot = useRef<HTMLDivElement>(null);
  const [longest, setLongest] = useState(0);

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setLongest(0);
    let last = performance.now();
    let max = 0;
    let frame = requestAnimationFrame(function tick(now) {
      if (now - last > max) setLongest((max = now - last));
      last = now;
      if (!still) dot.current!.style.transform = `translateX(${50 * Math.sin(now / 450)}%)`;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [since]);

  return (
    <div>
      <div className="flex justify-between gap-3 text-sm"><span className="font-medium">Main thread</span><span className="text-dim tabular-nums" data-testid="freeze">Longest freeze {Math.round(longest)} ms</span></div>
      <div className="mt-2 overflow-hidden rounded-full bg-page px-3 py-1.5" aria-hidden="true">
        <div ref={dot}><span className="mx-auto block size-4 rounded-full bg-accent" /></div>
      </div>
      <p className="mt-1.5 text-sm text-dim">Script moves this dot on every frame. When it stops, so does everything else.</p>
    </div>
  );
}

export function InpLab() {
  const [strategy, setStrategy] = useState<Strategy>("block");
  const [work, setWork] = useState(300);
  const [count, setCount] = useState(0);
  const [clicks, setClicks] = useState<Click[]>([]);
  const [resets, setResets] = useState(0);
  const running = useRef<AbortController>(undefined);
  const nextId = useRef(1);
  useEffect(() => () => running.current?.abort(), []);

  const reset = () => {
    running.current?.abort();
    setClicks([]);
    setResets((n) => n + 1);
  };

  const onClick = (e: MouseEvent) => {
    const handlerStart = performance.now();
    const input = e.timeStamp;
    // A newer click makes the older background work pointless.
    running.current?.abort();
    const { signal } = (running.current = new AbortController());

    if (strategy === "block") burn(work);
    setCount((n) => n + 1);
    const handlerEnd = performance.now();

    afterNextPaint((painted) => {
      setClicks((list) => [{ ...latency({ input, handlerStart, handlerEnd, painted }), id: nextId.current++, strategy, input }, ...list]);
      if (signal.aborted) return;
      if (strategy === "defer") setTimeout(() => burn(work));
      if (strategy === "slice") void burnInSlices(work, signal);
    });
  };

  const inp = interactionToNextPaint(clicks.map((c) => c.total));
  const shown = clicks.slice(0, ROWS);
  const scale = Math.max(200, ...shown.map((c) => c.total));
  const latest = clicks[0];
  const story = !latest
    ? ""
    : latest.inputDelay > 50
      ? `That click waited ${Math.round(latest.inputDelay)} ms before its handler could start, because earlier work was still running.`
      : latest.processing > 50
        ? `The handler ran for ${Math.round(latest.processing)} ms, and the basket could not change until it returned.`
        : latest.strategy === "defer"
          ? "The basket changed at once, then the work froze the page. Click twice quickly to feel it."
          : "The basket changed at once and the page stayed responsive while the work went on.";

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <Card title="Click the button">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line p-4">
            <div>
              <p className="font-semibold">Enamel camping mug</p>
              <p className="text-dim tabular-nums" data-testid="basket">{count} in basket</p>
            </div>
            <button onClick={onClick} className="touch-manipulation rounded-md bg-accent px-4 py-2.5 font-semibold text-on-accent select-none">Add to basket</button>
          </div>
          <p className="mt-3 text-dim">Each click also has to refresh the shop&rsquo;s recommendations, which is slow.</p>
          <label className="mt-4 grid gap-1.5 font-medium">
            <span className="flex justify-between">Work per click <span className="font-normal tabular-nums">{work} ms</span></span>
            <input type="range" min={50} max={600} step={50} value={work} onChange={(e) => setWork(Number(e.target.value))} />
          </label>
          <fieldset className="mt-3">
            <legend className="sr-only">When to do the work</legend>
            {STRATEGIES.map(({ id, label, hint }) => (
              <Option key={id} type="radio" name="strategy" label={label} hint={hint} checked={strategy === id} onChange={() => { setStrategy(id); reset(); }} />
            ))}
          </fieldset>
        </Card>

        <Card title="What happened" actions={<button onClick={reset} className="rounded-md border border-line px-2.5 py-1 text-sm hover:border-accent">Clear clicks</button>}>
          <Score metric="inp" value={inp} empty="Click the button to get a score." />
          <p className="mt-2 min-h-12 text-dim">{story}</p>
          <div className="mt-3"><Heartbeat since={resets} /></div>
        </Card>
      </div>

      <Card title="Your last clicks">
        <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-dim">
          {PARTS.map((p) => <li key={p.key} className="flex items-center gap-1.5"><span className={`h-3 w-4 rounded-xs ${p.color}`} />{p.name}</li>)}
        </ul>
        <table className="w-full table-fixed text-sm">
          <thead className="text-left text-dim">
            <tr>
              <th className="w-24 py-1 font-medium">Work</th>
              <th className="py-1 font-medium">Where the time went</th>
              {PARTS.map((p) => <th key={p.key} className="hidden w-20 py-1 text-right font-medium sm:table-cell">{{ inputDelay: "Wait", processing: "Handler", presentation: "Draw" }[p.key]}</th>)}
              <th className="w-18 py-1 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="tabular-nums" data-testid="clicks">
            {Array.from({ length: ROWS }, (_, i) => {
              const c = shown[i];
              return (
                <tr key={c?.id ?? `empty-${i}`} className="h-9 border-t border-line">
                  <td>{c && STRATEGIES.find((s) => s.id === c.strategy)!.name}</td>
                  <td>
                    {c && (
                      <span className="flex h-4 gap-0.5" aria-hidden="true">
                        {PARTS.filter((p) => c[p.key] / scale > 0.004).map((p) => <span key={p.key} className={`last:rounded-r-sm ${p.color}`} style={{ width: `${(c[p.key] / scale) * 100}%` }} />)}
                      </span>
                    )}
                  </td>
                  {/* Narrow screens keep the bar and the total. */}
                  {PARTS.map((p) => <td key={p.key} className="hidden text-right text-dim sm:table-cell">{c && Math.round(c[p.key])}</td>)}
                  <td className="text-right font-medium">{c && `${Math.round(c.total)} ms`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <Lesson
        code={CODE}
        why={
          <>
            <p>A browser tab does one thing at a time. While a script runs, clicks wait and nothing on the screen changes, so people click again or give up.</p>
            <p>INP is roughly the slowest interaction of the visit, from input to the next frame. 200 ms or less is good.</p>
            <p className="text-sm text-dim">These times are measured on your device with <Code>performance.now()</Code>. Only the work is made up: a loop that keeps the thread busy.</p>
          </>
        }
      />
    </>
  );
}
