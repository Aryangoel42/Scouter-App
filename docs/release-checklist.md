# Scouter — Release Checklist (Stage 7.5)

## 1. Release Decision (L1)
- **Status:** **Personal build for now** (confirmed in `docs/legal.md` §1).
- Not targeted for public App Store / Google Play distribution in v1.
- Before any future public store release, replace the isolated third-party Dragon Ball names/assets inventoried in `docs/legal.md` §1 and regenerate the wordmark/lockups if the app name changes.

## 2. Version, Build Numbers & App Config
- `app/app.json`:
  - `expo.version`: `1.0.0`
  - `expo.icon`: `./assets/branding/scouter-app-icon-1024.png`
  - `expo.splash.image`: `./assets/branding/scouter-horizontal-on-dark.png` (`contain`, `#0b0e14`)
  - `expo.ios.bundleIdentifier`: `com.scouter.app` · `buildNumber`: `"1"` · `deploymentTarget`: `"16.0"`
  - `expo.android.package`: `com.scouter.app` · `versionCode`: `1` · `minSdkVersion`: `29` · `adaptiveIcon`: `./assets/branding/scouter-app-icon-1024.png` (`#0b0e14`)
- Store master icon (`scouter-app-icon-store-1024.png`) and vector master (`scouter-symbol.svg`) are stored under `app/assets/branding/` for future store submission.

## 3. Bundle Hygiene & Asset Audit
Run inside `app/`:
```bash
npm run audit-assets
```
- Verified result: **`ASSET_AUDIT_OK: art=54, audio=31, branding=4, unused=0, l1_personal_build=true`**.
- Zero unused WebP sprites, backdrops, or WAV cues remain in `app/assets/`.

## 4. Personal Device Build Instructions (EAS / Local Dev Build)
Install/authenticate EAS CLI once, then build the internal distribution profile defined in `app/eas.json`:

```bash
# From app/
eas build --profile preview --platform android   # produces installable APK
eas build --profile preview --platform ios       # ad-hoc / personal device install
```

For local Expo development client iteration:
```bash
npx expo prebuild
npx expo run:ios --device
npx expo run:android --device
```

### Firebase Native Config (Required Before Cloud Sync Build)
Place your personal Firebase project config files (gitignored if private) before running native builds with `@react-native-firebase/*`:
- Android: `app/google-services.json`
- iOS: `app/GoogleService-Info.plist`
- Deploy Firestore rules and indexes from `firebase/`:
  ```bash
  firebase deploy --only firestore:rules,firestore:indexes
  ```

## 5. Physical-Device QA Checklist (Pending Connected Hardware)
- [ ] **Cold start:** Measure cold launch to interactive Home screen on a mid-range Android device (target `< 2.0 s`).
- [ ] **60 fps scroll spike (deferred from Stage 1.3):** Scroll 10 glowing `ChamferBox` cards under `Scanlines` and Home with 60 set boxes; record measured FPS. Fall back to Skia or tiled 1×4 PNG scanline image if below 60 fps.
- [ ] **Arena rapid strikes:** Tap Quick Strike buttons repeatedly in Arena combat; confirm 600 ms shared lockout, damage floats, shake, audio latency `< 15 ms`, and no dropped frames.
- [ ] **Hardware audio & haptics:** Verify cues obey the physical silent switch, quick-mute icon works in Arena/Scouter, and haptics fire under `reducedMotion: true`.
- [ ] **Screen readers:** Complete a manual VoiceOver (iOS) and TalkBack (Android) walkthrough across Consent, Calibration, Home, Arena, Victory, Scouter, and Settings.
- [ ] **Clean-install E2E:** Run all 5 Maestro flows in `e2e/` on one iPhone and one Android phone (`journey-0` through `journey-4`).
- [ ] **Privacy policy & disclaimer link:** Confirm health disclaimer and privacy summary are reachable from Consent and Settings.
