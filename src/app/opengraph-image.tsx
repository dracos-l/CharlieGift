import { ImageResponse } from "next/og";
import { siteConfig } from "@/site.config";

export const alt = siteConfig.siteTitle;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: "#f5f6f8", fontFamily: "sans-serif" }}>
        <div style={{ width: 96, height: 8, background: "#0f766e", borderRadius: 4, marginBottom: 40 }} />
        <div style={{ fontSize: 88, fontWeight: 700, color: "#101828", letterSpacing: -2 }}>{siteConfig.siteTitle}</div>
        <div style={{ fontSize: 40, color: "#5b6472", marginTop: 24 }}>Power rankings, records, rivalries and awards</div>
      </div>
    ),
    size,
  );
}
