# Button

A chamfered 48px-tall command button labelled in `pixel-label` caps.

**Markup.** `<button class="sc-chamfer sc-btn sc-btn--primary">End set</button>`. Add `.sc-btn--block` for full width. The consumer provides the label (1–2 words, a verb) and the handler.

**Variants.**
- `--primary`: `saiyan-gold` fill, `on-accent` text, `glow-gold`. The single most important action on the screen; one per view.
- `--ghost`: `slate-glass` fill, `scouter-green` edge and text. Secondary actions.
- `--danger`: `kaioken-crimson` fill. Destructive or session-ending actions only.

**States.** Hover brightens the glow; press shifts 1px down (ghost fills with `slate-raised`); focus shows a solid 2px `ink` ring offset 4px; `disabled` drops to `scouter-green-dim` edge, `slate-raised` fill, `ink-muted` label, no glow.

**Don't** use sentence case, icons-only buttons without `aria-label`, or more than one primary per screen.
