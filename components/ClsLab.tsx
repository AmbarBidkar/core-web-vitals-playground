"use client";

import { motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cumulativeScore, scoreShift } from "@/lib/cls";
import type { Rect, Shift } from "@/lib/cls";
import { PHONE, Phone, Photo, SiteHeader } from "./Phone";
import { Card, Code, Lesson, Option, PrimaryButton, Score } from "./ui";

const ARRIVALS = [
  { id: "image", at: 700, name: "Photo" },
  { id: "font", at: 1500, name: "Web font" },
  { id: "ad", at: 2300, name: "Ad" },
] as const;
type Source = (typeof ARRIVALS)[number]["id"];

const FIXES: { id: Source; label: React.ReactNode; hint: string }[] = [
  { id: "image", label: <>Set <Code>width</Code> and <Code>height</Code> on the photo</>, hint: "The browser works out the shape and holds the space." },
  { id: "font", label: <>Use <Code>font-display: optional</Code></>, hint: "A font that misses the first moment is saved for the next visit." },
  { id: "ad", label: <>Give the ad slot a <Code>min-height</Code></>, hint: "The gap is there before the ad is." },
];

interface Logged { source: Source; time: number; shift: Shift | null }

const CODE = `<!-- The attributes give the browser the aspect ratio -->
<img src="ferry.avif" width="1200" height="752" alt="A ferry at dusk">
<div class="ad-slot"><!-- ad script fills this --></div>

<style>
  img { max-width: 100%; height: auto; }
  .ad-slot { min-height: 72px; }
  @font-face {
    font-family: "Brand";
    src: url("/brand.woff2") format("woff2");
    font-display: optional;
  }
</style>`;

const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

export function ClsLab() {
  const [fixes, setFixes] = useState<Record<Source, boolean>>({ image: false, font: false, ad: false });
  const [run, setRun] = useState(0);
  const [arrived, setArrived] = useState<Source[]>([]);
  const [log, setLog] = useState<Logged[]>([]);
  const [previous, setPrevious] = useState<number | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  const before = useRef(new Map<string, Rect>());

  const score = cumulativeScore(log.flatMap(({ time, shift }) => (shift ? [{ time, score: shift.score }] : [])));
  const finished = log.length === ARRIVALS.length;
  const here = (id: Source) => arrived.includes(id);

  const start = () => {
    if (finished) setPrevious(score);
    setArrived([]);
    setLog([]);
    setRun((n) => n + 1);
  };

  useEffect(() => {
    if (run === 0) return;
    const timers = ARRIVALS.map(({ id, at }) => setTimeout(() => setArrived((a) => [...a, id]), at));
    return () => timers.forEach(clearTimeout);
  }, [run]);

  // Measures the real boxes right after each arrival, the way the browser does between frames.
  useLayoutEffect(() => {
    const origin = screen.current!.getBoundingClientRect();
    const after = new Map<string, Rect>();
    for (const el of screen.current!.querySelectorAll<HTMLElement>("[data-block]")) {
      const { x, y, width, height } = el.getBoundingClientRect();
      after.set(el.dataset.block!, { x: x - origin.x, y: y - origin.y, width, height });
    }
    const source = arrived.at(-1);
    if (source) {
      const shift = scoreShift(before.current, after, { width: origin.width, height: origin.height });
      setLog((l) => [...l, { source, time: performance.now(), shift }]);
    }
    before.current = after;
  }, [run, arrived]);

  const latest = log.at(-1)?.shift;
  const shifters = ARRIVALS.filter(({ id }) => log.some((l) => l.source === id && l.shift)).map((a) => a.name.toLowerCase());
  const textFont = here("font") && !fixes.font ? "font-sans" : "font-serif";

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[auto_minmax(0,1fr)]">
        <Phone ref={screen} label="Mock news article used for the layout shift test">
          <SiteHeader />
          <div className="px-4 pt-3">
            <div className={fixes.ad ? "min-h-18 rounded-md bg-site-gap" : ""} data-testid="ad-slot">
              {here("ad") && (
                <div className="flex h-18 items-center justify-between rounded-md bg-[#ffe08a] px-4">
                  <span className="font-semibold">Socks. Now 3 for 2.</span>
                  <span className="text-sm text-[#5b4a12]">Ad</span>
                </div>
              )}
            </div>
            <div className={textFont}>
              <p data-block="headline" className="pt-3 text-2xl leading-normal font-bold" style={{ lineHeight: "normal" }}>Night ferry returns after eleven years</p>
              <div data-block={fixes.image || here("image") ? "photo" : undefined} className="mt-3">
                {(fixes.image || here("image")) && (
                  <div className="rounded-md bg-site-gap" style={{ aspectRatio: "268 / 168" }}>{here("image") && <Photo />}</div>
                )}
              </div>
              <p data-block="intro" className="mt-3" style={{ lineHeight: "normal" }}>The first crossing left the harbor at nine last night with every cabin sold and a brass band on the car deck.</p>
              <p data-block="button" className="mt-3 w-fit rounded-md bg-site-ink px-4 py-2 font-sans text-sm font-semibold text-site">Save article</p>
              <p data-block="rest" className="mt-3" style={{ lineHeight: "normal" }}>Crews spent the winter refitting the ship, which had been moored upriver since the route closed. Tickets for the spring are on sale from Monday.</p>
            </div>
          </div>
          {latest && (
            <svg key={log.length} className="absolute inset-0" width={PHONE.width} height={PHONE.height} data-testid="outlines">
              {latest.moves.map(({ id, from, to }) => (
                <g key={id}>
                  <rect x={from.x} y={from.y} width={from.width} height={from.height} fill="none" stroke="#b3261e" strokeWidth="1.5" strokeDasharray="5 4" opacity="0.6" />
                  <motion.rect
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.25 }}
                    x={to.x} y={to.y} width={to.width} height={to.height} fill="#b3261e" fillOpacity="0.1" stroke="#b3261e" strokeWidth="2"
                  />
                </g>
              ))}
            </svg>
          )}
        </Phone>

        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Card title="Load the page" actions={<PrimaryButton onClick={start}>{run === 0 ? "Load page" : "Load again"}</PrimaryButton>}>
            <p className="mb-2 text-dim">The text is there at once. A photo, a web font and an ad turn up late.</p>
            {FIXES.map(({ id, label, hint }) => (
              <Option key={id} type="checkbox" label={label} hint={hint} checked={fixes[id]} onChange={(on) => { setFixes((f) => ({ ...f, [id]: on })); start(); }} />
            ))}
          </Card>
          <Card title="What happened">
            <Score metric="cls" value={log.length ? score : null} compare={previous === null ? undefined : { label: "Last run", value: previous }} empty={run === 0 ? "Load the page to get a score." : "Loading"} />
            <table className="mt-4 w-full table-fixed text-left text-sm">
              <thead className="text-dim">
                <tr><th className="py-1 font-medium">Arrived late</th><th className="py-1 font-medium">Farthest move</th><th className="py-1 text-right font-medium">Score</th></tr>
              </thead>
              <tbody className="tabular-nums">
                {ARRIVALS.map(({ id, name }) => {
                  const entry = log.find((l) => l.source === id);
                  const px = entry?.shift ? Math.round(entry.shift.distance * PHONE.height) : 0;
                  return (
                    <tr key={id} className="border-t border-line">
                      <td className="py-1.5">{name}</td>
                      <td className="py-1.5">{!entry ? "" : entry.shift ? `${px} px` : "Nothing moved"}</td>
                      <td className="py-1.5 text-right">{entry ? (entry.shift?.score ?? 0).toFixed(3) : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-3 min-h-12 text-dim">
              {finished && (shifters.length
                ? `The ${list(shifters)} pushed content the reader was already looking at. Red boxes show where the last shift moved things, dashed lines where they were.`
                : "Everything late landed in space that was already held for it, so nothing moved.")}
            </p>
          </Card>
        </div>
      </div>
      <Lesson
        code={CODE}
        why={
          <>
            <p>People start reading, or reach for a button, before a page has finished loading. When something arrives above them, they lose their place or tap the wrong thing.</p>
            <p>Each shift scores the share of the screen affected, times how far it moved. CLS is the worst burst of shifts, and 0.1 or less is good.</p>
            <p className="text-sm text-dim">Scores here come from the real boxes in the phone frame. Your browser scores a whole window, so its numbers for this page will be smaller.</p>
          </>
        }
      />
    </>
  );
}
