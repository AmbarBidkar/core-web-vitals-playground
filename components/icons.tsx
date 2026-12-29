import type { ReactNode } from "react";

const icon = (shape: ReactNode) =>
  function Icon() {
    return (
      <svg viewBox="0 0 20 20" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {shape}
      </svg>
    );
  };

export const CircleCheck = icon(<><circle cx="10" cy="10" r="7.5" /><path d="m6.8 10.2 2.2 2.2 4.2-4.6" /></>);
export const CircleX = icon(<><circle cx="10" cy="10" r="7.5" /><path d="m7.5 7.5 5 5m0-5-5 5" /></>);
export const TriangleAlert = icon(<><path d="M10 3 2.5 16.5h15L10 3Z" /><path d="M10 8.5v3.5m0 2.2v.1" /></>);
