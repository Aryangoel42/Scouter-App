# States

Loading, empty and error treatments. Every screen that fetches or senses something needs all three.

**Loading.** Keep the layout: `.sc-skel` blocks in the shape of what is coming (`--num` for a count, `--pips`, `--line`) on `skeleton-base`, with one `skeleton-sweep` scan line stepping down each block (`--ease-step`). Put `aria-busy="true"` and a label on the container. Under 300ms of wait, show nothing. A button that is working gets `aria-busy="true"` and keeps its label.

**Empty.** `.sc-state` inside a card: a small idle Reticle, a `pixel-title` heading that says what is missing, one sentence on how to fill it, and one ghost Button that does it.

**Error.** Crimson HudCard with `role="alert"`, the `alert` icon, a heading naming what failed, a sentence saying what is safe and how to fix it, and a danger Button for the fix. Never "Oops", never blame the user, always say what was kept.
