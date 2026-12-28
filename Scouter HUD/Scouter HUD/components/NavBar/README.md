# NavBar

The bottom tab bar with three destinations: **Home** (the Time Chamber and today's checklist), **Arena** (boss fights) and **Scouter** (stats, roadmap, boss radar). Each tab is a 20px stroked pixel icon (Scouter: the tilted scouter outline, a display panel, a connector and the eyepiece, drawn from the user's reference) over a `pixel-micro` label on `slate-glass`, under a `scouter-green-dim` hairline.

**Markup.** `<nav class="sc-nav" style="--tabs:3" aria-label="Primary">` with one `<a>` per tab holding `<span class="sc-icon" data-sc-icon="home|arena|scouter">` and the label. Current tab: `aria-current="page"`.

**Arena tab states** (`data-state` on its link):
- `locked` — no fight available: the `lock` icon, `ink-muted` at 60%, `aria-label="Arena, locked"`. It still opens the arena to show the next boss and how far away it is.
- `ready` — the day's XP hit 100% and a boss is waiting: gold icon with `glow-gold`, a stepped blink and a crimson notification square; `aria-label="Arena, boss ready"`. Stays until the fight is won.
- active — `aria-current="page"`, gold with the top bar.

**Rules.** Labels are one word, uppercase. Tabs are at least 62px tall. The ready glow is the only animated thing in the bar.
