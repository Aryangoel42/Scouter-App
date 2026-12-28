# BossHP

The boss's name, a 24px segmented crimson health bar and the regeneration ticker. On each hit the crimson fill drops in two frame-steps while a white "lag" bar follows 250ms later, so the size of the chunk stays readable.

**Markup.** `[data-sc-boss data-hp="6500" data-max="6500" data-regen="75"]` > `.sc-boss__head` (`h2.sc-boss__name`, `.sc-boss__hp` with `[data-hp-out]`) > `.sc-chamfer.sc-boss__track[role=meter]` (`.sc-boss__lag`, `.sc-boss__fill`) > `.sc-boss__meta` (regen rate and a `[data-sc-timer]` countdown). Drive it with `Scouter.setHP(boss, value)` or let an ArenaScreen `[data-sc-fight]` do it.

**Data.** `data-max` is the level's boss HP, `data-regen` its HP-per-minute. The timer counts the current 60-second regen window; at 00:00 the boss heals `data-regen` and the window restarts.
