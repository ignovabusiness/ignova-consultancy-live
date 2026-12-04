import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { OG_SIZE } from "./insights";
import { SITE_URL } from "./site";

/**
 * The generated preview pictures (Open Graph, 1200×627) for Insights pages without a featured picture of their own,
 * drawn at build time with the site's own Manrope (app/fonts) and logo: no font service, nothing fetched.
 */
const read = (...p: string[]) => readFileSync(path.join(process.cwd(), ...p));

export function previewImage({ eyebrow, title }: { eyebrow: string; title: string }) {
  const logo = `data:image/png;base64,${read("public", "brand", "ignova-logo-web.png").toString("base64")}`;
  const size = title.length > 80 ? 52 : title.length > 50 ? 60 : 68;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "radial-gradient(ellipse 70% 80% at 50% 0%, rgba(255,109,55,0.18), #ffffff 70%)",
          color: "#1c1f24",
          fontFamily: "Manrope",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn into the picture, not shown on a page */}
        <img src={logo} width={237} height={64} alt="" />
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 26, fontWeight: 700, color: "#c43d0f", letterSpacing: 1, textTransform: "uppercase" }}>{eyebrow}</div>
          <div style={{ fontSize: size, fontWeight: 700, lineHeight: 1.12, letterSpacing: -1 }}>{title}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, fontWeight: 500, color: "#4a5059" }}>
          <span>{new URL(SITE_URL).host}</span>
          <span>IT Service Management consultancy</span>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Manrope", data: read("app", "fonts", "manrope-500.woff"), weight: 500, style: "normal" },
        { name: "Manrope", data: read("app", "fonts", "manrope-700.woff"), weight: 700, style: "normal" },
      ],
    },
  );
}
