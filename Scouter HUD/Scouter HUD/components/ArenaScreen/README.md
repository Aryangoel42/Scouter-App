# ArenaScreen

**Stage 0.9 (closing D2, D3, U2, U5).** Interactive boss fight preview for LV 8 (`Majin Buu (Fat)`, `6,500 HP`, `+75 HP/min` regen) in **West City Skies**.

- **App bar:** 44 × 44 px back button, arena name, 44 × 44 px speaker mute toggle (`speaker` / `speaker-off` from `bundle.js`), and outlined crimson `LV 8 boss` badge.
- **BossHP header:** Displays the gold `ZENKAI +10%` badge beside Majin Buu's HP bar and regen countdown.
- **2×2 Quick Strike grid:** Tier 2 bundles from `content/levels.json` (`PUSH +10 · -250 HP`, `DIP +10 · -250 HP`, `PULL +5 · -125 HP`, `ROPE +25 · -50 HP`), each ≥ 64 px tall with `data-dmg`.
- **600 ms shared lockout:** Any strike dims all four buttons to 40% and ignores double-taps inside 600 ms.
- **5 s undo pill:** Shows `SET LOGGED (-{dmg} HP)` + `UNDO` after a non-lethal strike; clicking restores exact HP and plays `[260, 196]`. Never appears at `0 HP` / after a win.
- **7 states via the preview toolbar:** `locked` (U5: silhouette, HP, XP remaining, limit-break status, no Engage), `ready`, `engaged`, `paused` (`COMBAT PAUSED — CLOCK FROZEN`), `retreat` (`RETREAT FROM ARENA? BOSS HP WILL RESET. YOU GAIN +5% ZENKAI DMG.`), `timedOut` (`BOSS ESCAPED — +5% ZENKAI BUFF APPLIED`), and `won`. Each overlay traps focus and handles `Escape`.
