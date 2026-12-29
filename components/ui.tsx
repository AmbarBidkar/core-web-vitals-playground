"use client";

import { CircleCheck, CircleX, TriangleAlert } from "./icons";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { LIMITS, format, rate } from "@/lib/vitals";
import type { Metric } from "@/lib/vitals";

export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1600);
  };
  return (
    <button onClick={copy} aria-live="polite" className="rounded-md border border-line px-2.5 py-1 text-sm hover:border-accent">
      {{ idle: "Copy code", copied: "Copied", failed: "Copy blocked" }[state]}
    </button>
  );
}

export function PrimaryButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="min-w-40 rounded-md bg-accent px-4 py-2 font-semibold text-on-accent hover:opacity-90">
      {children}
    </button>
  );
}

export function Card({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-line bg-panel p-5">
      <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** A checkbox or radio with a line of explanation. `label` may contain code. */
export function Option({ type, name, checked, onChange, label, hint }: {
  type: "checkbox" | "radio";
  name?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  hint: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer gap-3 py-1.5">
      <input type={type} name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4 shrink-0" />
      <span className="min-w-0">
        <span className="font-medium">{label}</span>
        <span className="block text-sm text-dim">{hint}</span>
      </span>
    </label>
  );
}

export const Code = ({ children }: { children: ReactNode }) => <code className="font-mono text-[0.9em] wrap-anywhere">{children}</code>;

const RATINGS = {
  good: { text: "Good", tone: "text-good", Icon: CircleCheck },
  "needs-improvement": { text: "Needs improvement", tone: "text-warn", Icon: TriangleAlert },
  poor: { text: "Poor", tone: "text-bad", Icon: CircleX },
};
const NAMES: Record<Metric, string> = { cls: "Layout shift score", lcp: "Largest Contentful Paint", inp: "Interaction to Next Paint" };
const SCALE_END: Record<Metric, number> = { cls: 0.5, lcp: 6000, inp: 800 };

/** The score, its rating, and where it falls between good and poor. */
export function Score({ metric, value, compare, empty }: {
  metric: Metric;
  value: number | null;
  compare?: { label: string; value: number };
  empty: string;
}) {
  const { good, poor } = LIMITS[metric];
  const end = SCALE_END[metric];
  const at = (v: number) => `${Math.min(100, (v / end) * 100)}%`;
  const rating = value === null ? null : RATINGS[rate(metric, value)];
  const zones = [
    { from: 0, to: good, className: "bg-good/35" },
    { from: good, to: poor, className: "bg-warn/35" },
    { from: poor, to: end, className: "bg-bad/35" },
  ];
  return (
    <div data-testid="score">
      <p className="text-sm text-dim">{NAMES[metric]}</p>
      {/* Fixed height: this page should not shift while it teaches about shifting. */}
      <div className="flex h-20 flex-col justify-center gap-1 whitespace-nowrap sm:h-12 sm:flex-row sm:items-center sm:justify-start sm:gap-4" role="status">
        {value === null || !rating ? <span className="text-dim">{empty}</span> : (
          <>
            <span className="text-4xl font-bold tracking-tight">{format(metric, value)}</span>
            <span className={`flex items-center gap-1.5 font-medium ${rating.tone}`}><rating.Icon />{rating.text}</span>
          </>
        )}
      </div>
      <div className="-mx-1 overflow-x-clip px-1">
        <div className="relative mt-2 flex h-2.5 gap-0.5" aria-hidden="true">
          {zones.map((z) => <span key={z.from} className={`h-full rounded-xs ${z.className}`} style={{ flexGrow: (z.to - z.from) / good, flexBasis: 0 }} />)}
          {compare && <span className="absolute -top-1 h-4.5 w-2 -translate-x-1/2 rounded-xs border-2 border-dim bg-panel" style={{ left: at(compare.value) }} />}
          {value !== null && (
            // Slides by transform, because animating `left` counts as a layout shift.
            <span className="absolute inset-x-0 -top-1.5 transition-transform duration-300 motion-reduce:transition-none" style={{ transform: `translateX(${at(value)})` }}>
              <span className="block h-5.5 w-1.5 -translate-x-1/2 rounded-xs bg-ink ring-2 ring-panel" />
            </span>
          )}
        </div>
      </div>
      <div className="relative mt-2 h-5 text-sm whitespace-nowrap text-dim" aria-hidden="true">
        <span>Good</span>
        <span className="absolute -translate-x-1/2" style={{ left: at(good) }}>{format(metric, good).replace(/\.?0+(?= s|$)/, "")}</span>
        <span className="absolute -translate-x-1/2" style={{ left: at(poor) }}>{format(metric, poor).replace(/\.?0+(?= s|$)/, "")}</span>
        <span className="absolute right-0">Poor</span>
      </div>
      <p className="h-5 text-sm text-dim">
        {compare && <><span aria-hidden="true" className="mr-1.5 inline-block h-3 w-2 rounded-xs border-2 border-dim align-[-1px]" />{compare.label}: {format(metric, compare.value)}</>}
      </p>
    </div>
  );
}

/** The two explanation cards under every lab. */
export function Lesson({ why, code }: { why: ReactNode; code: string }) {
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[2fr_3fr]">
      <Card title="Why this matters"><div className="grid gap-3">{why}</div></Card>
      <Card title="Fix snippet" actions={<CopyButton text={code} />}>
        <pre tabIndex={0} className="overflow-x-auto rounded-lg bg-page p-4 font-mono text-sm leading-relaxed">{code}</pre>
      </Card>
    </div>
  );
}
