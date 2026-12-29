import type { Metadata } from "next";
import "@fontsource-variable/schibsted-grotesk/wght.css";
import "@fontsource-variable/source-serif-4/wght.css";
import "@fontsource-variable/spline-sans-mono/wght.css";
import "./globals.css";

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const title = "Core Web Vitals playground";
const description = "Cause a layout shift, a slow hero image and a frozen click, then switch on the fixes and watch CLS, LCP and INP change.";

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title,
  description,
  openGraph: { title, description, type: "website", url: "/" },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
