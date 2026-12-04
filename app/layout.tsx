import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "~/components/analytics";
import { Footer } from "~/components/footer";
import { Header } from "~/components/header";
import { INDEXABLE, organizationJsonLd, SITE_URL } from "~/lib/site";
import "./site.css";
import "./plates.css";
import "./pages.css";

/**
 * The fonts, all served from the site itself (no font service), SIL Open Font Licence (the texts are beside the files):
 * Manrope for text; Schibsted Grotesk for headings (DEC-400); Caveat for the one handwritten quotation on Home, so it
 * is not preloaded on every page.
 */
const manrope = localFont({ src: "./fonts/manrope-latin.woff2", weight: "200 800", display: "swap", variable: "--font-manrope" });
const schibsted = localFont({ src: "./fonts/schibsted-grotesk-latin.woff2", weight: "400 900", display: "swap", variable: "--font-schibsted" });
const caveat = localFont({ src: "./fonts/caveat-latin.woff2", weight: "400 700", display: "swap", variable: "--font-caveat", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Ignova: IT Service Management consultancy", template: "%s | Ignova" },
  description: "Independent IT Service Management advice: processes, platforms, automation and leadership, with a specialism in joiners, movers, leavers and equipment returns.",
  // Not indexed until launch (NEXT_PUBLIC_INDEXABLE=true at build switches it on).
  robots: INDEXABLE ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: { siteName: "Ignova", locale: "en_GB", type: "website" },
};

export const viewport: Viewport = { themeColor: "#1c1f24" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB" className={`${manrope.variable} ${schibsted.variable} ${caveat.variable}`}>
      <body>
        <a className="skip" href="#main">
          Skip to the content
        </a>
        <div className="page">
          <div className="glow" aria-hidden="true" />
          <Header />
          {children}
        </div>
        <Footer />
        <Analytics />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd()).replace(/</g, "\\u003c") }} />
      </body>
    </html>
  );
}
