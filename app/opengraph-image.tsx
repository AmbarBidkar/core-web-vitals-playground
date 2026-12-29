import { ImageResponse } from "next/og";

export const alt = "Core Web Vitals playground";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: 80, background: "#0f141b", color: "#e6ebf2" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 660 }}>
          <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>Core Web Vitals playground</div>
          <div style={{ fontSize: 34, marginTop: 28, color: "#9ba7b8" }}>Break a page, fix it, and watch CLS, LCP and INP change.</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: 270, height: 440, borderRadius: 28, background: "#ffffff", padding: 22 }}>
          <div style={{ height: 70, borderRadius: 8, background: "#a9c7f5" }} />
          <div style={{ height: 130, marginTop: 18, borderRadius: 8, border: "4px dashed #b3261e" }} />
          <div style={{ height: 130, marginTop: 18, borderRadius: 8, border: "4px solid #b3261e", background: "#fbe4e2" }} />
        </div>
      </div>
    ),
    size,
  );
}
