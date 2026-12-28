# PowerReading

The scouter's read-out of the user's power: the **Scouter** reference image (from the user's own asset group) in a small chamfered eyepiece frame with a green scan line sweeping it, beside the label `POWER READING`, a large `telemetry` number in `scouter-green` with `text-glow-green`, the level and form (`LV 8 · SSJ 3`), and a status that reads `SCANNING…` then `LOCKED` in gold.

**Behaviour.** On load the number scans up from 0 in 18 frames (~1s) with a little jitter, then locks to the real value and the sweep stops. Under reduced motion it shows the locked value at once. No sound (it plays without a user gesture).

**Markup.** `.sc-reading[data-sc-reading]` > `.sc-chamfer.sc-reading__eye` (`img` + `.sc-reading__scan`) + `.sc-reading__info` (labels, `.sc-reading__num[data-sc-count="13700"][aria-live]`, `.sc-reading__status[data-sc-status]`). Put it in a HudCard at the top of the ScouterScreen.

**Data.** The number is the user's power reading — `powerLevel × 1,150 + sum of vector levels × 65 + boss XP` (13,700 in the preview: 11,280 at calibration + 2,420 XP). The level line comes from `powerLevel`.
