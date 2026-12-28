# Scouter — logo usage guide

## 1. The logo
- **Idea:** an S built from four targeting-bracket pieces, the scouter locking on to you.
- **Construction:**
  - a 15 × 15 pixel grid, with strokes 3 cells wide
  - two one-cell bevels, echoing the cut corners of the app's cards
  - the same shape upside down
- **Versions:**
  - symbol
  - horizontal lockup (symbol + SCOUTER)
  - stacked lockup
  - wordmark alone
  - app icon (symbol on an obsidian tile)
- **Primary use:** Saiyan Gold symbol on obsidian. In lockups on dark backgrounds, the word SCOUTER is set in Scouter Ink.

## 2. Clear space
Keep a clear zone of **one stroke** around the logo on every side. One stroke is the thickness of the S's bars, a fifth of the symbol's height. The zone scales with the logo.

## 3. Minimum size
| Version | Screen | Print |
|---|---|---|
| Symbol | 16 px (use the favicon or app-icon tile on light backgrounds) | 6 mm |
| Horizontal lockup | 160 px wide | 30 mm wide |
| Stacked lockup | 80 px wide | 18 mm wide |

## 4. Colour
| Name | Role | HEX | RGB | CMYK (approx.) |
|---|---|---|---|---|
| Saiyan Gold | the symbol | #F3C304 | 243 195 4 | 0 20 98 5 |
| Obsidian | background, one-colour version | #0B0E14 | 11 14 20 | 45 30 0 92 |
| Scouter Ink | the word SCOUTER on dark | #E6FFEF | 230 255 239 | 10 0 6 0 |

- **Contrast:** gold on obsidian is 11.6 : 1, which passes easily. Gold on white is only 1.7 : 1, so it fails.
- **Approved pairs:**
  - gold (with ink wordmark) on obsidian
  - obsidian one-colour on white or light grey
  - white one-colour on obsidian or on photos
  - gold one-colour on obsidian
- **On light backgrounds:** use the obsidian version, or the app-icon tile.
- **CMYK:** the values are computed approximations; proof them before printing. No Pantone match has been chosen yet.
- **Scouter Green** (#00FF66) is a UI accent, not a logo colour.

## 5. Typography
- **The wordmark:** a custom pixel drawing, not a font. Use the files and never retype it.
- **App UI fonts:** Press Start 2P for headings, Space Mono for body text, JetBrains Mono for numbers. All three are under the SIL Open Font License.

## 6. Don'ts
- Don't stretch, squash or rotate the logo.
- Don't recolour it outside the palette, and don't put the gold symbol on white.
- Don't add glows, shadows, outlines or gradients to the logo itself. The app may glow around it.
- Don't smooth or anti-alias the pixel steps. Scale by whole-number multiples when you can.
- Don't rearrange or resize the parts of a lockup, and don't swap in the reticle O from the other concepts.

## 7. Files
| Folder or file | What it is |
|---|---|
| `scouter-symbol.svg` | the master symbol, in gold |
| `scouter-horizontal*.svg` · `scouter-stacked*.svg` | lockups (`-on-dark` = gold + ink) |
| `scouter-app-icon-store-1024.png` | store upload, full bleed |
| `scouter-app-icon.svg` · `scouter-app-icon-1024.png` | rounded tile for mockups and docs |
| `symbol/` | black, white, gold and obsidian one-colour versions; square; PNGs at 64, 256 and 1024; web icons |
| `symbol/favicon.ico` · `favicon.svg` · `apple-touch-icon.png` · `icon-192/512.png` · `maskable-512.png` | the web icon set, plus `site.webmanifest` and `head-snippet.html` |
| `horizontal/` · `stacked/` | one-colour lockups and PNGs |
| `board.html` · `slides/` | the presentation board with mockups |

## 8. Notes
- **Masters:** all files are clean SVG paths: no live text, rasters, filters or strokes, one or two colours each. Every file passed the skill's audit.
- **App icon:** for the App Store and Play Store, upload `scouter-app-icon-store-1024.png`. It's square and full-bleed, with no transparency, because the store applies its own corner mask. Use `scouter-app-icon.svg` (rounded) only in mockups and docs.
- **Trademark:** not cleared. Run a trademark search before any public release.
