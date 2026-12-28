# StrikeButton

The arena's single, oversized action: an 88px-tall full-width chamfered gold button that logs one explosive set and deals its damage. It presses 3px into the screen; each strike shakes the screen (6-frame `steps` shake), flashes the boss sprite white and floats the damage number.

**Markup.** `<button class="sc-chamfer sc-strike" data-sc-strike data-dmg="650">` with `.sc-strike__main` (`+10 DIAMOND PUSH-UPS`) and `.sc-strike__sub` (damage per set). Disabled until Engage; the sub-line then says why.

**Rules.** One per screen, pinned above the nav where the thumb rests. The label states the reps and the movement, never "Attack". Announce each result in an `aria-live` line ("Hit for 650. 3,250 HP left."). Shake and flashes stop under reduced motion; the numbers still update.

**Data.** `data-dmg` = reps × the movement's multiplier for the user's level (the app computes it; the button only displays it).
