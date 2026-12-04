/**
 * The brand lockup: the logo with its motto under the wordmark, as the Founder drew it (3 December 2026): regular weight,
 * capitals a third of the wordmark's x-height, starting under the "n" and ending with the final full stop on the "a"'s
 * right edge. Sized from one variable (--logo-h); the rest is measured per face (the --motto-* values on .lockup).
 * The light version is for white backgrounds, the dark one for charcoal. Never in the header (the motto would be too
 * small).
 */
export function Lockup({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const dark = tone === "dark";
  return (
    <div className={["lockup", dark ? "on-dark" : "", className ?? ""].filter(Boolean).join(" ")}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a static export serves the logo as it is */}
      <img src={dark ? "/brand/ignova-logo-light.png" : "/brand/ignova-logo-web.png"} alt="Ignova" width={1580} height={426} />
      <p className="tagline">
        ITSM<span className="dot">.</span> Reignited<span className="dot">.</span>
      </p>
    </div>
  );
}
