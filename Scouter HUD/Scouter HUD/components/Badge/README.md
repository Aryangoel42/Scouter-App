# Badge

A 24px chamfered tag in `pixel-micro` caps (10px) for status, tiers, unlocks and alerts.

**Markup.** `<span class="sc-chamfer sc-badge">Tier II</span>`. The consumer provides 1–3 words; keep under 16 characters.

**Tones.**
- default: green outline for status and the current tier (`Tier II`, `Synced`). Unlit.
- `--gold`: only for the moment a transformation or tier is unlocked (a toast, a results screen). It is gold because it is the thing happening now; at most one per screen, never as a permanent label.
- `--crimson`: high-intensity tags (HR zone 5, failed rep). `kaioken-crimson` fill, `on-accent` text. Put it next to the reading it explains.
- `--outline-crimson --live` with `.sc-badge__dot`: recording or live state; the dot blinks in two steps (off under reduced motion).
- `sc-chamfer--dim` + `--muted`: inactive.

**Don't** use a badge as a button, or stack more than two in one row of a card header.
