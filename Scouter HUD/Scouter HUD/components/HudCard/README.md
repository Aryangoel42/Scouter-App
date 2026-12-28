# HudCard

A translucent slate-glass panel with 45° chamfered top-left and bottom-right corners and a 1.5px edge — the container for every block of data.

**Markup.** `<section class="sc-chamfer sc-card">` with optional `.sc-card__head` (`.sc-card__eyebrow` + `.sc-card__id`), `.sc-card__title`, `.sc-card__body`. The consumer provides the content and the width; the card sizes to its content.

**Edges.**
- Default (`scouter-green` edge, no glow): any data or structure panel. Cards are unlit so the lit ones mean something.
- `.sc-chamfer--gold` + `.sc-card--active`: the one card the user is acting on right now (current set, selected target), lit with `glow-gold`. One per screen.
- `.sc-chamfer--crimson` + `.sc-card--alert`: a warning that needs action, lit with `glow-crimson`. Add `role="alert"`.
- `.sc-chamfer--glow`: opt-in `glow-green` for the one green panel that must stand out (a scan in progress). Rarely needed.
- `.sc-chamfer--dim`: secondary or disabled panels.
- `.sc-chamfer--sm`: uses `bevel-sm` for cards under 64px tall.

**Labels.** `.sc-card__eyebrow` (green) is the card's heading. Data labels inside a card are `ink-muted` (see Telemetry) — don't colour them green.

**Do** keep padding at `space-4` and gaps between cards at `space-3`. **Don't** round corners, nest a card in a card, or put a crimson edge on anything that isn't an alert.

The chamfer is drawn with `::before` (fill) and `::after` (an even-odd ring), so don't use those pseudo-elements on the same node.
