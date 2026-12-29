# Core Web Vitals playground

Three labs that break a page in a common way, then fix it:

- **CLS:** a photo, a web font and an ad arrive late. Shifted boxes are outlined, and the score is computed from their real positions using the Layout Instability formula.
- **LCP:** a loading waterfall for a slow connection, with four fixes to switch on. This one is a deterministic simulation (`lib/lcp.ts`), so it gives the same result everywhere.
- **INP:** real click-to-paint latency on your device, split into waiting, handler and drawing time, for blocking, deferred and sliced work.

```sh
npm install
npm run dev        # http://localhost:3000
npm test
npm run build
npx vercel --prod  # deploy this folder
```
