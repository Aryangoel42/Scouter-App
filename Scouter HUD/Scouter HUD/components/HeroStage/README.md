# HeroStage

The player's current form — the Hero sprite for their `powerLevel` — standing on the screen's Backdrop, with a level badge (`LV 8 · SSJ 3`) at top-left.

**Markup.** `.sc-stage` (set `--stage-h`, default 240px) > `.sc-badge.sc-stage__level` + `img.sc-stage__sprite`. Alt text states form and level.

**States.** Default. `--fatigue`: the sprite pulses red every 2.4s (desaturated with a crimson glow) over a faint crimson pool, and the badge becomes an outlined crimson `Fatigued`. Under reduced motion the red glow is held, not pulsed.

**Data.** Sprite = `Hero sprites/hero-<form>.webp` for the level (see LevelRoadmap). The sprite swaps only on a won boss fight, never otherwise.
