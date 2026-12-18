import { ImageResponse } from "next/og";

/** Renders the Abdirahman monogram as a PNG at any size (used for favicon, Apple and PWA icons). */
export function brandIcon(size: number, { maskable = false } = {}) {
  const pad = maskable ? size * 0.12 : 0;
  const inner = size - pad * 2;
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: maskable ? "#0a1430" : "transparent" }}>
        <div style={{ width: inner, height: inner, borderRadius: maskable ? 0 : inner * 0.22, background: "#1f6bff", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width={inner * 0.62} height={inner * 0.62} viewBox="0 0 32 32">
            <path d="M7 27 16 5l9 22M10.4 19.5h11.2" fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
