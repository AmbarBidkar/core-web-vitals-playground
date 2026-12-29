"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { NO_FIXES, simulateLoad } from "@/lib/lcp";
import type { LcpFixes, Load, Row } from "@/lib/lcp";
import { seconds } from "@/lib/vitals";
import { Phone, Photo, SiteHeader } from "./Phone";
import { Card, Code, Lesson, Option, PrimaryButton, Score } from "./ui";

/** Every combination of fixes finishes inside this, so the axis never moves. */
const AXIS_END = 5000;
const TICKS = [0, 1000, 2000, 3000, 4000, 5000];
const BASELINE = simulateLoad(NO_FIXES);

const FIXES: { id: keyof LcpFixes; label: React.ReactNode; hint: string }[] = [
  { id: "hero", label: <>Drop <Code>loading=&quot;lazy&quot;</Code>, add <Code>fetchpriority=&quot;high&quot;</Code></>, hint: "The photo is requested with the HTML instead of after layout." },
  { id: "defer", label: <>Load app.js with <Code>defer</Code></>, hint: "The script stops holding up the first paint." },
  { id: "resize", label: "Serve a smaller photo", hint: "90 KB AVIF at the size shown, instead of a 480 KB JPEG." },
  { id: "swap", label: <>Use <Code>font-display: swap</Code></>, hint: "Text shows in a fallback font while the web font loads." },
];

const CODE = `<head>
  <link rel="stylesheet" href="/styles.css">
  <script src="/app.js" defer></script>
</head>

<!-- The largest thing on the first screen: never lazy -->
<img src="hero-800.avif"
     srcset="hero-800.avif 800w, hero-1200.avif 1200w"
     sizes="100vw" width="1200" height="752"
     fetchpriority="high" alt="A ferry at dusk">

<style>
  @font-face {
    font-family: "Brand";
    src: url("/brand.woff2") format("woff2");
    font-display: swap;
  }
</style>`;

const pct = (ms: number) => `${(ms / AXIS_END) * 100}%`;
const TWEEN = { duration: 0.3 };

function Bar({ from, to, className }: { from: number; to: number; className: string }) {
  // The 2px taken off the end keeps touching phases apart.
  return <motion.span initial={false} animate={{ left: pct(from), width: `calc(${pct(to - from)} - 2px)` }} transition={TWEEN} className={`absolute ${className}`} />;
}

function describe(r: Row): string {
  return `${r.label}, ${r.kb} KB. Requested ${seconds(r.requested)}, first byte ${seconds(r.firstByte)}, done ${seconds(r.done)}${r.run ? `, runs until ${seconds(r.run[1])}` : ""}.`;
}

function Marker({ at, name, top }: { at: number; name: string; top: string }) {
  const late = at > AXIS_END * 0.6;
  return (
    <motion.div initial={false} animate={{ left: pct(at) }} transition={TWEEN} className={`pointer-events-none absolute bottom-0 border-l-[1.5px] border-dashed border-ink ${top}`}>
      <span className={`absolute top-0 bg-panel px-1.5 text-sm leading-5 whitespace-nowrap ${late ? "right-0" : "left-0"}`}>{name} {seconds(at)}</span>
    </motion.div>
  );
}

function Waterfall({ load, time }: { load: Load; time: number }) {
  const [focus, setFocus] = useState<Row["id"] | null>(null);
  const focused = load.rows.find((r) => r.id === focus);
  return (
    <figure>
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-dim">
        <li className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-dim" />Waiting</li>
        <li className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-xs bg-one" />Downloading</li>
        <li className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-xs bg-two" />Running script</li>
      </ul>
      <div className="grid grid-cols-[5.5rem_minmax(0,1fr)]">
        <div className="pt-12">
          {load.rows.map((r) => <div key={r.id} className="flex h-8 items-center font-mono text-sm">{r.label}</div>)}
        </div>
        <div className="relative pt-12">
          {TICKS.map((t) => <span key={t} className="absolute top-12 bottom-0 border-l border-line" style={{ left: pct(t) }} />)}
          {load.rows.map((r) => (
            <div
              key={r.id}
              tabIndex={0}
              role="img"
              aria-label={describe(r)}
              onMouseEnter={() => setFocus(r.id)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(r.id)}
              onBlur={() => setFocus(null)}
              className={`relative h-8 ${focus === r.id ? "bg-ink/8" : ""}`}
            >
              <Bar from={r.requested} to={r.firstByte} className="top-[15px] h-0.5 bg-dim" />
              <Bar from={r.firstByte} to={r.done} className="top-2 h-4 rounded-r-sm bg-one" />
              {r.run && <Bar from={r.run[0]} to={r.run[1]} className="top-2 h-4 rounded-r-sm bg-two" />}
            </div>
          ))}
          {/* What has not happened yet at the chosen moment is faded. */}
          <span className="pointer-events-none absolute inset-x-0 top-12 bottom-0 origin-right bg-panel/70" style={{ transform: `scaleX(${1 - time / AXIS_END})` }} />
          <Marker at={load.textAt} name="Text" top="top-0" />
          <Marker at={load.lcp} name="LCP" top="top-6" />
        </div>
        <span />
        <div className="relative h-6 text-sm whitespace-nowrap text-dim" aria-hidden="true">
          {TICKS.map((t, i) => (
            <span key={t} className={`absolute top-1 ${i === 0 ? "" : i === TICKS.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`} style={{ left: pct(t) }}>{t / 1000} s</span>
          ))}
        </div>
      </div>
      <figcaption className="mt-2 min-h-10 text-sm text-dim">{focused ? describe(focused) : "Point at a row, or tab to it, for its exact times."}</figcaption>
    </figure>
  );
}

export function LcpLab() {
  const [fixes, setFixes] = useState<LcpFixes>(NO_FIXES);
  const [time, setTime] = useState(AXIS_END);
  const [playing, setPlaying] = useState(false);
  const load = useMemo(() => simulateLoad(fixes), [fixes]);

  // One simulated second takes one real second.
  useEffect(() => {
    if (!playing) return;
    const from = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(AXIS_END, Math.max(0, now - from));
      setTime(t);
      if (t < AXIS_END) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const saved = BASELINE.lcp - load.lcp;
  const fixed = Object.values(fixes).some(Boolean);
  const story = !fixed
    ? "app.js blocks the first paint. Only then does the browser find the lazy photo, and it is a big download."
    : fixes.hero && !fixes.defer
      ? "The photo starts early, but it now shares the connection with a script that blocks the first paint, so text shows up later. Fix the script too."
      : saved === 0
        ? "Text appears sooner, which people notice, but LCP is the photo here and that has not moved."
        : `The photo appears ${seconds(saved)} sooner than with no fixes.`;

  const showText = time >= load.textAt;
  const showHero = time >= load.heroAt;
  const started = time >= load.renderStart;
  return (
    <>
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-1 gap-3">
          <Phone label={!started ? "The page is still blank" : `The page shows ${[showText && "text", showHero && "the photo"].filter(Boolean).join(" and ") || "only its layout"}`}>
            {started && (
              <>
                <div className={showText ? "" : "invisible"}><SiteHeader /></div>
                <div className={`px-4 pt-3 ${time >= load.rows.find((r) => r.id === "font")!.done ? "font-sans" : "font-serif"}`}>
                  <p className={`h-19 pt-1 text-2xl leading-tight font-bold ${showText ? "" : "invisible"}`}>Night ferry returns after eleven years</p>
                  <div className="mt-3 rounded-md bg-site-gap" style={{ aspectRatio: "268 / 168" }}>{showHero && <Photo />}</div>
                  <p className={`mt-4 leading-normal ${showText ? "" : "invisible"}`}>The first crossing left the harbor at nine last night with every cabin sold and a brass band on the car deck.</p>
                </div>
              </>
            )}
          </Phone>
          <label className="mx-auto grid w-full max-w-80 gap-1 text-sm">
            <span className="flex justify-between"><span className="font-medium">What a visitor sees at</span><span className="tabular-nums">{seconds(time)}</span></span>
            <input type="range" min={0} max={AXIS_END} step={50} value={time} onChange={(e) => { setPlaying(false); setTime(Number(e.target.value)); }} aria-valuetext={seconds(time)} />
          </label>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Card title="Load the page" actions={<PrimaryButton onClick={() => setPlaying((p) => !p)}>{playing ? "Stop" : "Play in real time"}</PrimaryButton>}>
            <p className="mb-2 text-dim">The photo is the largest thing on the first screen, so LCP is the moment it appears.</p>
            {FIXES.map(({ id, label, hint }) => (
              <Option key={id} type="checkbox" label={label} hint={hint} checked={fixes[id]} onChange={(on) => setFixes((f) => ({ ...f, [id]: on }))} />
            ))}
          </Card>
          <Card title="What happened">
            <Score metric="lcp" value={load.lcp} compare={fixed ? { label: "With no fixes", value: BASELINE.lcp } : undefined} empty="" />
            <p className="mt-2 mb-5 min-h-12 text-dim">{story}</p>
            <Waterfall load={load} time={time} />
          </Card>
        </div>
      </div>
      <Lesson
        code={CODE}
        why={
          <>
            <p>LCP is when the biggest thing on the first screen shows up. Until then the page feels like it is still loading. 2.5 seconds or less is good.</p>
            <p>A slow LCP is often not one big problem but a queue: the photo waits for layout, layout waits for a script, and the script waits for the network.</p>
            <p className="text-sm text-dim">This lab is a simulation of a slow phone connection (150 ms round trips, 1.6 Mbps), so results are the same on every device.</p>
          </>
        }
      />
    </>
  );
}
