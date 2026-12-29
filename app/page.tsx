import { Playground } from "@/components/Playground";

export default function Page() {
  return (
    <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Core Web Vitals playground</h1>
        <p className="mt-2 text-dim">Break a page in three common ways, then switch on the fixes and watch the score change.</p>
      </header>
      <Playground />
    </main>
  );
}
