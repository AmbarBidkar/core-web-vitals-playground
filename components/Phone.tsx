import type { ReactNode, Ref } from "react";

export const PHONE = { width: 300, height: 540 };

/** A fixed-size viewport for the mock site. Its content is a picture of a page, not part of this one. */
export function Phone({ children, ref, label }: { children: ReactNode; ref?: Ref<HTMLDivElement>; label: string }) {
  return (
    <div className="mx-auto w-fit max-w-full rounded-[1.75rem] border border-line bg-panel p-2.5">
      <div ref={ref} role="img" aria-label={label} className="relative max-w-full overflow-hidden rounded-[1.2rem] bg-site text-site-ink" style={PHONE}>
        {children}
      </div>
    </div>
  );
}

export function SiteHeader() {
  return (
    <div className="flex h-11 items-center justify-between border-b border-site-gap px-4">
      <span className="font-serif text-lg font-bold">The Ferry Post</span>
      <span className="grid gap-1"><i className="block h-0.5 w-5 bg-site-ink" /><i className="block h-0.5 w-5 bg-site-ink" /></span>
    </div>
  );
}

/** The article photo, drawn so that the demo never waits on a real download. */
export function Photo() {
  return (
    <svg viewBox="0 0 268 168" className="block h-auto w-full rounded-md" aria-hidden="true">
      <rect width="268" height="168" fill="#f3c9a0" />
      <circle cx="190" cy="74" r="24" fill="#fff0cf" />
      <path d="M0 92 52 62l40 24 38-34 52 40 40-18 46 26v68H0Z" fill="#7f93b8" />
      <rect y="104" width="268" height="64" fill="#2f5f86" />
      <path d="M0 124h268M0 142h268" stroke="#4d7fa6" strokeWidth="2" strokeDasharray="26 14" />
      <path d="M70 112h116l-14 22H86Z" fill="#fff" /><path d="M92 96h64v16H92Z" fill="#d8503f" /><path d="M116 80h12v16h-12Z" fill="#fff" />
      <path d="M100 101h8m6 0h8m6 0h8m6 0h8" stroke="#fff" strokeWidth="4" />
    </svg>
  );
}
