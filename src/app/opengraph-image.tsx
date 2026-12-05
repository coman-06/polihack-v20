import { ImageResponse } from "next/og";
import { APP_NAME } from "@/lib/brand";

// The link preview card for every page: name, one line, the icon. Plain and high contrast so it reads in a small chat preview.
export const alt = `${APP_NAME}: the front desk is an agent. People approve every change.`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const WRENCH =
  "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 96px",
          background: "#ffffff",
          color: "#171717",
          borderTop: "16px solid #171717",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <div
            style={{
              width: 148,
              height: 148,
              borderRadius: 32,
              background: "#171717",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="#fafafa" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
              <path d={WRENCH} />
            </svg>
          </div>
          <div style={{ fontSize: 104, fontWeight: 700, letterSpacing: -3 }}>{APP_NAME}</div>
        </div>
        <div style={{ marginTop: 56, fontSize: 52, lineHeight: 1.25, color: "#404040", maxWidth: 960 }}>
          The front desk is an agent. People approve every change.
        </div>
      </div>
    ),
    size,
  );
}
