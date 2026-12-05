import { ImageResponse } from "next/og";

// The home-screen icon: the same dark tile and white wrench as icon.svg, at Apple's 180 px.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const WRENCH =
  "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z";

export default function AppleIcon() {
  return new ImageResponse(
    (
      // iOS rounds the corners itself, so the tile is a plain square.
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#171717" }}>
        <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="#fafafa" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
          <path d={WRENCH} />
        </svg>
      </div>
    ),
    size,
  );
}
