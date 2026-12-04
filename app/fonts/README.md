# Fonts

Served from the site itself (no font service), each under the SIL Open Font License 1.1 with its licence beside it:

- `manrope-latin.woff2` (`OFL.txt`): Manrope, the text face, variable weights 200 to 800.
- `manrope-500.woff`, `manrope-700.woff`: static Manrope weights for the Open Graph images made at build time (Satori
  reads WOFF, not WOFF2 or variable fonts).
- `schibsted-grotesk-latin.woff2` (`OFL-schibsted-grotesk.txt`): Schibsted Grotesk, the heading face (DEC-400),
  variable weights 400 to 900. Pages read it through `--font-display`; the footer motto uses its Regular weight. The motto's
  size, tracking, indent and lift (`--motto-*` on `.lockup`) depend on the face and the logo file, so measure them
  again if either changes.
- `caveat-latin.woff2` (`OFL-caveat.txt`): Caveat, the handwriting face, for the one quotation on Home only (never for
  text people read at length). Not preloaded.

The latin subsets come from the design branch (`project/design/consultancy-home/2026-12-03-r7/assets/fonts/`).
