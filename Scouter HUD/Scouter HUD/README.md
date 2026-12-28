A dark-mode mobile UI language that fuses a retro 16-bit anime arcade with a tactical scouter HUD: obsidian glass, CRT scanlines, chamfered panels, glowing green data and gold power-ups. Built for a 390 × 844 phone viewport.

## Brand

**Promise.** *Log the set. Power up.* Scouter turns a 16-level calisthenics matrix into a saga: each logged set fills the day's XP, a full day summons the level's villain, and beating it evolves your form and upgrades the matrix. Miss a day and you pay for it.

**Personality.**

| Trait | Means | Do | Don't |
|---|---|---|---|
| Tactical | Reads like an instrument | `FORM 98%`, `HR ZONE 5` | "You're crushing it!" |
| Earned | Rewards are for work done | `LV 9 · SSJ 4` after a boss | Gold or praise for opening the app |
| Accountable | Missed days cost something, stated plainly | "5% of banked XP drained (−210)" | Guilt copy, streak-shaming, vague threats |
| Terse | Fewest words that still instruct | "Ease off on the way up" | Paragraphs, filler, exclamation marks |
| Playful underneath | Arcade energy in pictures and motion, not in jokes | Sprite changes with tier, stepped animation | Puns, memes, emoji |

**Tone by moment.** During a set: commands and numbers only. After a set: one result line plus the next step. Errors: say what failed, what was kept and the fix ("Your 8 sets are saved on this phone"). Empty: what's missing and the one action that fills it.

**Mark.** See BrandBoard and the **Logos** group: a chamfered phosphor tile with a lens and eyepiece cut out and a gold lock pixel. In the app bar it sits left of `SCOUTER` as `.sc-lockup`.

## Journeys

The system is built around five journeys; each has reference screens.

0. **The Scouter Calibration (First-Time Onboarding)** — CalibrationScreen: open to a first-person POV through the reddish-pink Scouter visor framing a glitched green `?` silhouette inside yellow directional lock-on arrows (`→`, `◀`, `▲`), with alien telemetry at the top and vector readouts pushed to the outer margins. Set your variation tier and max unbroken reps/hold across the 4 matrix vectors (`PUSH`, `PULL`, `LEGS`, `CORE`) to lock in your starting `powerLevel` (1–16) before entering `HomeScreen`.
1. **The Daily Grind** — HomeScreen: open to the Time Chamber, see your form and the day's XP, tap a SetChecklist box per set (gold fill, blip, XP nudge), finish the day for the gold "Workout complete" Banner and banked XP.
2. **The Limit Break** — HomeThreatScreen → ArenaScreen → VictoryScreen: the XP cap opens the ThreatAlert and lights the Arena tab; in the arena, Engage starts the 60-second regen clock, each StrikeButton tap logs a set and chunks the BossHP; at zero the screen flashes, `powerLevel` increments, the sprite evolves and the matrix upgrades.
3. **The Scouter Check** — ScouterScreen: stats, the 16-level LevelRoadmap (open any level for its skills), and the BossRadar showing the XP left to the next fight.
4. **The Penalty** — HomeFatigueScreen: after an unexcused missed day the sprite pulses red, a crimson Banner states the XP drained, and a crimson card offers the two ways to clear fatigue.

**Data.** `powerLevel` (Firestore; first set by calibration, the weakest of the four vector levels) drives the form, sprite, arena backdrop, boss and matrix; the weekday picks today's exercises. Each level's boss, arena backdrop, max HP, regen and XP cap follow the boss roster in the UX spec; the skill lists in the previews are tier benchmarks.

**Sound.** Logging and combat use short square-wave blips from `bundle.js` (`Scouter.blip`); always offer a mute (`Scouter.mute(true)`).

## Voice and copy

- Set every heading, button, tab and badge in UPPERCASE pixel type; keep them to 1–3 words (`ENGAGE`, `LV 8 · SSJ 3`, `TO THE ARENA`).
- Speak like a readout: terse nouns and numbers, not sentences. `PWR LVL 08,240`, `FORM 98%`, `SET 3/5 · SQUAT`. `LV` is the `powerLevel`; show it with the form name (`LV 8 · SSJ 3`).
- Every label must earn its place: no camera numbers, link codes or ids that the user can't act on.
- Use `//` and `·` as separators (`TARGET // SUBJECT-01`). Always show units in `ink-muted` after the number.
- Coaching and helper copy is the one place for sentence case, in `body` / `body-sm`: "Ease off for 30 seconds."
- No emoji. Glyphs, if any, are stroked pixel icons.

## Token layers

- **Primitives** hold raw values: `night-950/900/850`, `mist-400`, `mint-50`, `green-500`, `gold-500`, `crimson-500`, plus their alpha steps (`green-500-a50`, `night-900-a85`…). Never reference them from a component.
- **Semantic** tokens alias primitives by role: `obsidian`, `slate`, `slate-glass`, `scouter-green`, `saiyan-gold`, `kaioken-crimson`, `ink`, `ink-muted`, `scrim`… Screens and one-off layouts use these.
- **Component** tokens alias semantics for one job: `btn-primary-fill`, `btn-primary-label`, `btn-ghost-edge`, `btn-danger-fill`, `card-fill`, `card-edge`, `card-edge-active`, `card-edge-alert`, `pip-done/now/fail/empty`, `nav-active`, `nav-idle`, `focus-ring`, `skeleton-base`, `skeleton-sweep`. Components in `bundle.css` read these, so a component can be retuned without touching the palette.
- Never write a hex value in a component or screen.

## Colour roles

- Ground every screen in `obsidian` and lay the CRT grid over it: a 1px `scanline` line every `scanline-pitch` (4px), above content so it reads through cards.
- `scouter-green` is structure and data: card edges, reticles, every read-only value (power level, time under tension, tier), card eyebrow headings. Data labels are `ink-muted`, not green. Use `scouter-green-dim` (50%) for dividers, ticks, empty-pip outlines and inactive edges — never for text.
- `saiyan-gold` means "what you're doing now". On a screen it marks at most: the active card, the primary button, the active nav tab, plus the current rep pip inside the active card. On setup screens it also marks the slider being set, and a gold badge appears only at the moment a tier is unlocked. On CalibrationScreen the visor is a setup surface too: gold marks the lock-on arrows, the target `?`, the selected tier and the power/form being set. Never put gold on read-only data.
- `kaioken-crimson` is alerts and high-intensity tags only (heart-rate zone 5, failed rep, REC, low battery). Every crimson value gets words that say why — a crimson Badge naming the condition plus one line of advice. It reads on `obsidian` and `slate`, not as text on `slate-raised`.
- Card fill is `slate-glass` (slate at 85%); use solid `slate` for sheets and modals, `slate-raised` for tracks, wells and empty pips.
- Body copy is `ink`; secondary copy and units `ink-muted`. Text on any green, gold or crimson fill is `on-accent`.

## Type

- `pixel` (Press Start 2P) for headings and controls only: `pixel-display` screen titles, `pixel-title` app bar and card titles, `pixel-label` buttons, `pixel-micro` (10px) badges, card eyebrows and nav tabs. 10px is the floor on mobile; never for paragraphs or data labels.
- Data labels (`HEART`, `DEPTH`, slider labels) are `telemetry` at 12px/500, uppercase with 0.06em tracking, in `ink-muted` — readable at a glance mid-set and quieter than the pixel headings.
- `telemetry` (JetBrains Mono) for every number: `telemetry-xl` for the live rep count (one per screen), `telemetry-lg` hero readouts, `telemetry` cell and slider values, `telemetry-sm` units, coordinates and status bar. Use tabular figures and zero-pad (`08`, `00:42`).
- `body` (Space Mono) for coaching and descriptive copy.

## Shape, line and glow

- Corners are never rounded (`radius-none`). Cut the top-left and bottom-right corners at 45°: `bevel-md` (8px) on cards, buttons, sliders; `bevel-sm` (4px) on badges, pips and thumbs. Use the `.sc-chamfer` primitive in `components/bundle.css`.
- Borders are `stroke-hud` (1.5px). Cards are unlit by default; only the active card (`glow-gold`), alerts (`glow-crimson`), the primary and danger buttons glow, applied as `filter: drop-shadow` so the glow follows the cut. `.sc-chamfer--glow` adds `glow-green` to one green panel when it must stand out. Text glow (`text-glow-green`) is for the live rep count and the wordmark only. Hairlines are `stroke-hair`.
- Focus: a solid 2px `ink` outline offset 4px on every interactive element.
- Motion tokens live in `bundle.css`: `--dur-press` 80ms (tap feedback), `--dur-fast` 150ms (colour, glow), `--dur-base` 240ms (state change, entrance), `--dur-slow` 400ms (screen reveal); `--ease-out` for movement and `--ease-step` (4 frames) for arcade things — pips filling, meters, skeleton sweeps.
- Allowed motion: tap feedback on every control (scale .98 and a dimmed glow), one staggered entrance per screen (`.sc-enter`, 60ms apart, 12px rise), the scanning reticle, the REC blink and loading sweeps. Nothing else moves. All of it stops under reduced motion.

## States

Every data screen ships loading, empty and error states (see States): skeletons in the shape of the content with a stepped scan sweep and `aria-busy`; an empty card with one action; a crimson error card that says what was kept and how to fix it.

## Spacing and layout

- 16px screen gutter and card padding (`space-4`), 12px between cards (`space-3`), 24px between sections (`space-5`), 4px pip gaps (`space-1`).
- Touch targets are at least 44px tall: buttons 48px, nav tabs 62px, the slider row 44px.
- Home leads with the form and the day's XP, then the checklist; the arena leads with the boss's HP and puts the one StrikeButton under the thumb.
- One card per job. If two neighbouring cards describe the same moment, merge them.

## Imagery and icons

- Use the transparent cutouts for anything placed on a card: **Hero sprites** (`hero-<tier>.webp`, ordered by power tier — swap the sprite as the user's tier changes) and **Villain sprites** (`villain-<name>.webp`, opponents and challenge targets). Each is 768px on its long side; render with `image-rendering: pixelated`.
- The original renders stay in **Goku all States**, **villans** and **Backgrounds**, now named by what they show. Use the originals only where their dark square background is wanted (full-bleed splash, share cards).
- Every screen sits on a scene. Use the **Backdrops** group (web-ready 720px WebP copies of Backgrounds, watermark cropped) through the Backdrop component: behind a whole screen at `backdrop-screen` (45%) with a `scrim`, inside a Viewport at `backdrop-panel` (90%), or full-bleed at `backdrop-full` (70%) for splash and results screens. Add `--alert` (`crimson-wash`) for high-intensity scenes.
- Match the scene to the moment: training rooms (`time-chamber`, `time-chamber-hud`, `lab-tank`, `reactor-room`) for workouts, arenas for challenges, storm / lava / orbit scenes for boss fights (the level's arena: `golden-sky` standing in for West City Skies, the LV 8 arena) and fatigue. The Time Chamber (`time-chamber`) is Home; `reactor-room` is the Scouter.
- Text never sits straight on a scene: it goes on a glass card, a `.sc-chip`, or `scrim-strong`.
- Alt text describes what the image tells the user (the scan result, the opponent's name), not just "sprite".
- Icons: 20px stroked SVGs from `bundle.js` — `<span class="sc-icon" data-sc-icon="scan"></span>`, or `Scouter.icon(name)`. The set: `train`, `scan`, `log`, `me`, `alert`, `close`, `back`, `timer`, `heart`, `bolt`. They take `currentColor`. No emoji.
