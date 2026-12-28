# Scouter — Release Decision & Legal Copy

Date: 2026-12-28 · Stage 0.16 (closes **L1, L2**; supplies copy for **U8 / Stage 6.1**)

This document records the release decision, the third-party IP inventory to keep isolated for any future public launch, the health & exercise disclaimer (Consent screen + full reference text), the plain-English privacy policy, and draft age-rating questionnaire answers for Apple App Store and Google Play.

---

## 1. Release Decision (L1)

- **Decision (from UX Spec, p. 22):** **Personal build for now.** Scouter is **not** cleared for public Apple App Store or Google Play distribution in its current form.
- **Isolation check:**
  - `content/levels.json` isolates all 16 levels' third-party form names, boss names, and arena backdrop names in one validated data file.
  - `content/calibration.json` contains **zero** third-party character, form, boss, or place names.
  - Visual assets containing third-party likenesses or references are isolated under `Scouter HUD/Scouter HUD/assets/` (listed below).
- **Future public release gate:** Before any public store submission, every third-party term in `content/levels.json`, every UI/mechanic term listed below, and every likeness-bearing asset group under `Scouter HUD/Scouter HUD/assets/` must be replaced with original names and artwork.

### Third-Party Terms Inventory (`content/levels.json`)

| LV | Form (`short` / `full`) | Boss (`boss.name`) | Backdrop (`backdrop`) |
| --- | --- | --- | --- |
| 1 | `BASE` / Base Form | Nappa | Rocky Wasteland *(generic)* |
| 2 | `KAIOKEN` / Kaioken | Vegeta (Scouter) | Gizard Wasteland |
| 3 | `FSSJ` / False SSJ | Lord Slug | Frozen West City |
| 4 | `SSJ 1` / Super Saiyan 1 | Frieza (Full Power) | Dying Namek |
| 5 | `SSJ G2` / SSJ Grade 2 | Perfect Cell | Hyperbolic Time Chamber |
| 6 | `S-KAIO` / Super Kaioken | Pikkon | Other World Arena |
| 7 | `SSJ 2` / Super Saiyan 2 | Majin Vegeta | Rocky Canyons *(generic)* |
| 8 | `SSJ 3` / Super Saiyan 3 | Majin Buu (Fat) | West City Skies |
| 9 | `SSJ 4` / Super Saiyan 4 | Baby Vegeta | New Planet Plant |
| 10 | `SSG` / SSJ God | Beerus | Earth's Stratosphere *(generic)* |
| 11 | `SSB` / SSJ Blue | Golden Frieza | Rocky Seashore *(generic)* |
| 12 | `SSB KK` / SSB Kaioken | Hit | Nameless Planet Ring |
| 13 | `SSB EVO` / SSB Evolution | Merged Zamasu | Ruined Future City |
| 14 | `UI SIGN` / UI Sign | Kefla | Tournament Arena (Intact) *(generic)* |
| 15 | `MUI` / Mastered UI | Jiren | Tournament Arena (Shattered) *(generic)* |
| 16 | `PUI` / Perfected UI | Planet-Eater Moro | Destroyed Earth Crater *(generic)* |

*Generic backdrops may still need art review if they depict recognizable franchise landmarks.*

### UI / Mechanic Terms to Rename Before Public Release

- `"Scouter"` (app title, tab name, visor framing)
- `"Senzu Bean"` / `"Senzu"` (streak-earned rest/recovery item)
- `"Zenkai"` (combat damage bonus after retreat/timeout)
- `"Time Chamber"` (e.g., `ENTER TIME CHAMBER` calibration button)
- Franchise-derived token/identifier names in code and design system (e.g., `saiyan-gold`, `kaioken-crimson`) — internal only, rename during cleanup for consistency.

### Asset Groups (`Scouter HUD/Scouter HUD/assets/`)

| Asset Group | Files | Public Release Action |
| --- | --- | --- |
| `Hero sprites/` | 21 `.webp` + `README.md` (22 total) | **Replace** — depicts franchise hero transformations (`hero-base`, `hero-kaioken`, `hero-ssj1`–`4`, `hero-ssg`, `hero-ssb`, `hero-ui-*`, etc.). |
| `Goku all States/` | 21 source files | **Replace / remove** — source artwork for hero sprites. |
| `Villain sprites/` | 18 `.webp` + `README.md` (19 total) | **Replace** — depicts franchise bosses (`villain-nappa`, `villain-vegeta-*`, `villain-frieza-*`, `villain-cell`, `villain-buu`, `villain-beerus`, `villain-hit`, `villain-zamasu-fused`, `villain-kefla`, `villain-jiren-*`, `villain-moro`, `villain-Pikkon`, etc.). |
| `villans/` | 17 source files | **Replace / remove** — source artwork for villain sprites. |
| `Backdrops/` | 21 `.webp` + `README.md` (22 total) | **Audit & replace** — replace any recognizable franchise locations (e.g., `backdrop-time-chamber*`, `backdrop-tournament-*`); verify remaining landscapes are original. |
| `Backgrounds/` | 20 source files | **Audit & replace / remove** — source artwork for backdrops. |
| `Scouter/` | 4 files | **Replace** — `scouter-reference*` and `calibration-silhouette.webp` depict franchise visor/character silhouette. |
| `Flow renders/` | 8 files | **Remove / regenerate** — design preview renders containing third-party sprites and terms. |
| `Logos/` | 66 files across root + `symbol/`, `horizontal/`, `stacked/` (`scouter-symbol.svg`, `scouter-wordmark.svg`, `scouter-horizontal*`, `scouter-stacked*`, `scouter-app-icon*`, `USAGE-GUIDE.md`, `README.md`) | **Rename files & regenerate wordmark/lockups** — Lock-on S symbol is original and approved (D9), but the wordmark and horizontal/stacked lockups contain `"SCOUTER"` and must be regenerated if the app name changes for a public release. |

---

## 2. Health & Exercise Disclaimer (L2 / U8 / Stage 6.1)

### Short Consent-Screen Copy

Shown once before `CalibrationScreen` with a single gold primary action (`CONTINUE`). Voice matches Scouter: calm, tactical, plain sentence case, no hype, no emoji.

> **Body copy:**
>
> Scouter tracks bodyweight workouts for informational and motivational use. It is not medical advice. Stop immediately if you feel pain, dizziness, or shortness of breath, and consult a qualified physician before starting or increasing an exercise routine.
>
> **Privacy summary line:**
>
> Your workouts save locally on your device and optionally sync to your account. Analytics are off by default; we do not sell your data or show ads.

*(Opt-in analytics toggle sits immediately below the privacy summary line, defaulted to `OFF`.)*

### Full Health & Exercise Disclaimer (Settings / Legal Reference)

> **Health and Exercise Disclaimer**
>
> Scouter is a personal bodyweight fitness tracker designed for general informational, organizational, and motivational purposes only. Nothing in this app constitutes medical advice, diagnosis, treatment, or a substitute for guidance from a licensed physician or certified physical therapist.
>
> **Consult a professional first.** Before beginning calibration, any workout plan, jump-rope conditioning, running targets, or high-effort boss fight sets, consult a qualified healthcare provider—especially if you have a history of cardiovascular conditions, joint or spine injuries, dizziness, high blood pressure, or are returning after a prolonged break.
>
> **Train within your limits.** Every exercise tier, rep target, hold duration, and run distance in Scouter is a suggested benchmark, not a requirement. You are responsible for using proper form, warming up adequately, and adjusting volume or intensity to match your physical condition. Partial sets are built into Scouter so you can stop short of failure whenever needed.
>
> **Stop on warning signs.** Discontinue exercising immediately and seek medical attention if you experience sharp or persistent pain, chest discomfort, lightheadedness, fainting, nausea, or unusual shortness of breath.
>
> **Assumption of risk.** Exercise carries an inherent risk of injury. By using Scouter, you acknowledge that you participate voluntarily and assume full responsibility for your safety and training decisions. To the extent permitted by applicable law, the developer of Scouter is not liable for injuries, damages, or losses resulting from your use of the app or participation in any workout.

---

## 3. Privacy Policy (L2)

**Effective date:** 2026-12-28 · **App:** Scouter

Scouter is built local-first and collects only the minimum data needed to save your workouts, sync your progress across devices, and keep the app stable.

### 1. Data Stored on Your Device
- Your workout logs (sets, reps, hold times, run distance/duration entered manually), progression stats (level, XP, streak, boss clears), calibration values, and preferences (sound, haptics, motion, rest day, reminder time) are stored locally on your device so Scouter works offline from Day 1.
- In-progress boss fight state is saved locally so you can resume after switching apps or closing the app briefly.

### 2. Account & Cloud Sync (Firebase)
- **Anonymous authentication:** When a network connection is available, Scouter assigns an anonymous Firebase user ID to back up your data. Your app works offline before sign-in completes.
- **Optional account linking:** You may optionally link a **Google** or **Apple** account to sync progress across devices or recover your profile. If an existing profile is found on that account, you choose which single profile to keep; Scouter never merges profiles automatically.
- **Firestore cloud storage:** Your profile stats and append-only set logs are stored in Google Cloud Firestore and restricted by security rules so only your authenticated account can read or write them.

### 3. Diagnostics & Analytics
- **Crash reporting (Firebase Crashlytics):** Enabled by default to help diagnose crashes and app stability issues. Crash reports exclude personally identifiable information (PII) and free-text notes.
- **Usage analytics (Firebase Analytics):** **Off by default.** Analytics are enabled only if you explicitly opt in on the Consent screen (and may be changed in Settings). When enabled, Scouter records only a small allowlist of numeric and enum events (such as `calibration_completed`, `set_logged`, `boss_victory`, or `fatigue_triggered`). No names, emails, user IDs, or free-text entries are attached.

### 4. Notifications & Location
- **Notifications:** Scouter offers one optional daily local reminder at a time you choose. It is **off by default** and scheduled strictly on your device—no push-notification server tracks you.
- **Location:** Scouter does **not** request GPS or location permissions in v1. Sunday run distance and duration are entered manually.

### 5. No Ads, No Data Selling
- Scouter contains no third-party advertising networks and does **not** sell, rent, or broker your personal data.

### 6. Data Retention & Account Deletion
- You can permanently delete your account and all associated data at any time inside the app via **Settings → Delete account**.
- Deleting your account removes your remote Firestore profile and set logs, deletes your authentication link, clears your local profile, and returns the app to the first-run Consent screen.
- Data export is not offered in v1.

### 7. Children's Privacy
- Scouter is not directed at children under 13 and does not knowingly collect personal information from children under 13.

### 8. Changes & Contact
- This policy applies to the current personal build and will be updated with a published support contact address and web URL before any future public App Store or Google Play release.
- **Contact:** `[Developer contact email — to be added before any public release]`

---

## 4. Age Rating Questionnaire Answers (L2)

Draft answers assuming **v1 scope** (manual workout logging, stylized 16-bit retro boss combat without blood/gore, no chat or UGC, no ads, no IAP, no location tracking). *Verify against the latest store questionnaire wording prior to any future submission.*

### Apple App Store Age Rating

| Questionnaire Item | Draft Answer | Notes |
| --- | --- | --- |
| Cartoon or Fantasy Violence | **Infrequent / Mild** | Stylized 16-bit pixel boss sprite takes hit flashes and damage numbers when you tap workout-set strike buttons. No realistic weapons, injury, or suffering. |
| Realistic Violence | **None** | — |
| Prolonged Graphic or Sadistic Realistic Violence | **None** | — |
| Profanity or Crude Humor | **None** | — |
| Mature / Suggestive Themes | **None** | — |
| Horror / Fear Themes | **None** | — |
| Alcohol, Tobacco, or Drug Use or References | **None** | — |
| Simulated Gambling | **None** | — |
| Sexual Content or Nudity | **None** | — |
| Graphic Sexual Content and Nudity | **None** | — |
| Medical / Treatment Information | **None** | General fitness tracking with disclaimer; not medical advice or diagnosis. |
| Contests / Gambling / Loot Boxes | **No** | Zero monetization or randomized rewards. |
| Unrestricted Web Access | **No** | — |
| Made for Kids | **No** | Intended for general teen/adult bodyweight training. |

**Expected Apple App Store Rating:** **9+** (triggered solely by Infrequent/Mild Cartoon or Fantasy Violence).

### Google Play IARC Questionnaire

| Questionnaire Item | Draft Answer | Notes |
| --- | --- | --- |
| Category | **Health & Fitness** (or **Utility / Productivity**) | Calisthenics tracker with gamified boss battles. |
| Violence (fantasy / cartoon / stylized) | **Yes — Mild fantasy violence** | Stylized 16-bit pixel boss encounters triggered by logging bodyweight sets; no blood, gore, or realistic combat. |
| Blood / Gore / Realistic Violence | **No** | — |
| Fear / Horror | **No** | — |
| Sexuality / Nudity | **No** | — |
| Language / Profanity | **No** | — |
| Controlled Substances (Alcohol / Tobacco / Drugs) | **No** | — |
| Gambling / Simulated Gambling | **No** | — |
| Miscellaneous: Users interact or exchange content (UGC) | **No** | Single-player only; no chat, friends, or leaderboards in v1. |
| Miscellaneous: Shares user's current physical location | **No** | Manual run entry only in v1. |
| Miscellaneous: Allows purchasing digital goods | **No** | No ads, subscriptions, or in-app purchases in v1. |
| Miscellaneous: Contains ads | **No** | — |

**Expected Google Play IARC Rating:** **Everyone 10+ (E10+)** in North America / **PEGI 7** in Europe (or **Everyone** if the mild abstract hit-flash depiction is classified as non-violent).
