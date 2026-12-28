# StatusBar

A 44px top bar for mockups and full-screen views: clock left; signal bars, link and battery right, all in `telemetry-sm` `ink`.

**Markup.** `<div class="sc-status">` with the time, then `.sc-status__right` holding `.sc-status__bars` (three `<i>`, add `.off` to unlit bars; give it `role="img"` and an `aria-label` such as "Signal 2 of 3"), a `LNK` label and `.sc-status__batt`. Add `.sc-status--low` below 15% battery to turn the battery reading `kaioken-crimson`.

**Rules.** Never draw signal with text glyphs — screen readers read them out. Keep 24px side padding (`space-5`) so it clears rounded display corners.
