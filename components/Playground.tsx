"use client";

import { MotionConfig, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ClsLab } from "./ClsLab";
import { InpLab } from "./InpLab";
import { LcpLab } from "./LcpLab";

const TABS = [
  { id: "cls", name: "Layout shift", Lab: ClsLab },
  { id: "lcp", name: "Loading", Lab: LcpLab },
  { id: "inp", name: "Interaction", Lab: InpLab },
] as const;

export function Playground() {
  const [active, setActive] = useState<(typeof TABS)[number]["id"]>("cls");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const load = () => {
      const tab = TABS.find((t) => `#${t.id}` === location.hash);
      if (tab) setActive(tab.id);
    };
    load();
    addEventListener("hashchange", load);
    return () => removeEventListener("hashchange", load);
  }, []);

  const select = (i: number) => {
    const index = (i + TABS.length) % TABS.length;
    setActive(TABS[index]!.id);
    history.replaceState(null, "", `#${TABS[index]!.id}`);
    buttons.current[index]?.focus();
  };
  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(to);
  };
  const { Lab } = TABS.find((t) => t.id === active)!;

  return (
    <MotionConfig reducedMotion="user">
      <div role="tablist" aria-label="Labs" className="flex gap-5 border-b border-line sm:gap-8">
        {TABS.map(({ id, name }, i) => (
          <button
            key={id}
            ref={(el) => { buttons.current[i] = el; }}
            role="tab"
            id={`tab-${id}`}
            aria-controls="lab"
            aria-selected={active === id}
            tabIndex={active === id ? 0 : -1}
            onClick={() => select(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`relative pb-3 text-left ${active === id ? "" : "text-dim hover:text-ink"}`}
          >
            <span className="block text-lg font-semibold">{id.toUpperCase()}</span>
            <span className="block text-sm">{name}</span>
            {active === id && <motion.span layoutId="tab-line" className="absolute inset-x-0 -bottom-px h-0.5 bg-accent" transition={{ duration: 0.2 }} />}
          </button>
        ))}
      </div>
      {/* Only the open lab is mounted, so nothing hidden is timing or animating. */}
      <div role="tabpanel" id="lab" aria-labelledby={`tab-${active}`} className="grid grid-cols-1 gap-5">
        <Lab />
      </div>
    </MotionConfig>
  );
}
