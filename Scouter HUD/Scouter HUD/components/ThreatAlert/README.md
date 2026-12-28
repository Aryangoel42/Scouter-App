# ThreatAlert

The modal that fires when the day's XPBar reaches 100%: the next boss as a crimson-edged black silhouette, the title "A NEW THREAT APPROACHES", one sentence naming the boss and the reward, and two actions — **To the arena** (primary) and **Later** (text button). Choosing Later leaves the Arena tab in its `ready` glow until the fight happens.

**Markup.** `.sc-threat[role=dialog][aria-modal=true]` covering the screen on `scrim-strong`, holding `.sc-chamfer.sc-threat__panel` > `img.sc-threat__sil` (the Villain sprite; the filter turns it to a silhouette, `alt=""` because the text names it) + `h2.sc-threat__title` + `p.sc-threat__body` + `.sc-threat__actions`. Move focus to the primary button on open; Escape equals Later.

**Copy.** Name the boss and the unlock ("Defeat him to unlock Level 9"). The title is fixed copy across all bosses.
