# BossRadar

A small scope (green rings, a slow sweep, your gold square at the centre, the boss as a crimson blip) beside the next boss's name, the XP still needed to trigger the fight, and an XPBar toward that trigger.

**Markup.** `.sc-radar` > `.sc-radar__scope[role=img]` (inline SVG: `.ring`, `.sweep`, `.you`, `.blip`) + `.sc-radar__info`. The `aria-label` reads the whole thing ("Majin Buu, 250 XP away"). The blip moves toward the centre as the XP gap closes (place it at `distance = 48 × remaining / cap` from centre).

**Data.** Boss = current level's boss; remaining = daily cap − today's XP (the fight triggers when a day fills). The sweep stops under reduced motion.
