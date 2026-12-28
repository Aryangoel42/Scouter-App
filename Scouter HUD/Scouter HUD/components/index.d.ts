// Scouter HUD is class-based CSS (components/bundle.css). bundle.js adds three helpers on window.Scouter.
export type ScouterIcon = 'home' | 'arena' | 'scouter' | 'lock' | 'check' | 'skull' | 'train' | 'scan' | 'log' | 'me' | 'alert' | 'close' | 'back' | 'timer' | 'heart' | 'bolt' | 'speaker' | 'speaker-off' | 'gear';
export interface ScouterFormName {
  short: string;
  full: string;
}
export interface Scouter {
  /** The 16 form names, index = powerLevel - 1 ('BASE FORM' … 'PERFECTED UI'). */
  forms: string[];
  /** The 16 form names with short and full labels matching content/levels.json, index = powerLevel - 1. */
  FORM_NAMES: ScouterFormName[];
  /** Level 1–16 for one calibration vector: (tier − 1) × 4 + quarter of cap reached (1–4). */
  vectorLevel(tier: 1 | 2 | 3 | 4, value: number, cap: number): number;
  /** Mute or unmute the 8-bit feedback blips (check, strike, complete). */
  mute(muted: boolean): void;
  /** Play one square-wave blip or a sequential array of frequencies across ms. */
  blip(freq?: number | number[], ms?: number): void;
  /** Set an XPBar ([data-sc-xp]) to a value; clamps to data-max, returns the value. */
  setXP(bar: HTMLElement, value: number): number;
  /** Set a BossHP ([data-sc-boss]) to a value; clamps to data-max, returns the value. */
  setHP(boss: HTMLElement, value: number): number;
  /** The approved Lock-on S brand mark as SVG markup (256-unit viewBox; colours from .sc-mark classes). */
  mark(): string;
  /** The target-reticle SVG markup (100-unit viewBox, colours itself with currentColor). */
  reticle(): string;
  /** A 20px stroked pixel icon as SVG markup; '' for an unknown name. */
  icon(name: ScouterIcon): string;
  icons: ScouterIcon[];
  /** Fills every [data-sc-mark], [data-sc-reticle] and [data-sc-icon] under root and wires .sc-slider fills, [data-sc-day] checklists (check → gold fill, blip, XP nudge, complete banner, threat alert) [data-sc-calibrate] onboarding (tiers + sliders → visor read-out, weakest vector sets powerLevel, lock), and [data-sc-fight] arenas (engage → 60s regen timer; strike → damage, shake, victory flash). Runs once on load; call again after inserting markup. */
  hydrate(root?: ParentNode): void;
}
declare global { interface Window { Scouter: Scouter } }
