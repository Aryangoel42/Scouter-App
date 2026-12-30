import type { ImageSourcePropType } from 'react-native';

import heroBase from '../assets/art/heroes/hero-base.webp';
import heroKaioken from '../assets/art/heroes/hero-kaioken.webp';
import heroFalseSsj from '../assets/art/heroes/hero-false-ssj.webp';
import heroSsj1 from '../assets/art/heroes/hero-ssj1.webp';
import heroSsjArmor from '../assets/art/heroes/hero-ssj-armor.webp';
import heroSuperKaioken from '../assets/art/heroes/hero-super-kaioken.webp';
import heroSsj2 from '../assets/art/heroes/hero-ssj2.webp';
import heroSsj3 from '../assets/art/heroes/hero-ssj3.webp';
import heroSsj4 from '../assets/art/heroes/hero-ssj4.webp';
import heroSsg from '../assets/art/heroes/hero-ssg.webp';
import heroSsb from '../assets/art/heroes/hero-ssb.webp';
import heroSsbKaioken from '../assets/art/heroes/hero-ssb-kaioken.webp';
import heroSsbOutline from '../assets/art/heroes/hero-ssb-outline.webp';
import heroUiSign from '../assets/art/heroes/hero-ui-sign.webp';
import heroUiMastered from '../assets/art/heroes/hero-ui-mastered.webp';
import heroUiAvatar from '../assets/art/heroes/hero-ui-avatar.webp';
import heroRest from '../assets/art/heroes/hero-rest.webp';
import heroAttackBeam from '../assets/art/heroes/hero-attack-beam.webp';
import heroFatigued from '../assets/art/heroes/hero-fatigued.webp';

import villainNappa from '../assets/art/villains/villain-nappa.webp';
import villainVegetaArmor from '../assets/art/villains/villain-vegeta-armor.webp';
import villainNamekianArmored from '../assets/art/villains/villain-namekian-armored.webp';
import villainFriezaFinal from '../assets/art/villains/villain-frieza-final.webp';
import villainCell from '../assets/art/villains/villain-cell.webp';
import villainPikkon from '../assets/art/villains/villain-Pikkon.webp';
import villainVegetaDark from '../assets/art/villains/villain-vegeta-dark.webp';
import villainBuu from '../assets/art/villains/villain-buu.webp';
import villainSilverWarlordA from '../assets/art/villains/villain-silver-warlord-a.webp';
import villainBeerus from '../assets/art/villains/villain-beerus.webp';
import villainFriezaGolden from '../assets/art/villains/villain-frieza-golden.webp';
import villainHit from '../assets/art/villains/villain-hit.webp';
import villainZamasuFused from '../assets/art/villains/villain-zamasu-fused.webp';
import villainKefla from '../assets/art/villains/villain-kefla.webp';
import villainJirenA from '../assets/art/villains/villain-jiren-a.webp';
import villainMoro from '../assets/art/villains/villain-moro.webp';

import backdropCanyonDay from '../assets/art/backdrops/backdrop-canyon-day.webp';
import backdropRedCanyonDusk from '../assets/art/backdrops/backdrop-red-canyon-dusk.webp';
import backdropFrozenCity from '../assets/art/backdrops/backdrop-frozen-city.webp';
import backdropLavaPlateau from '../assets/art/backdrops/backdrop-lava-plateau.webp';
import backdropTimeChamber from '../assets/art/backdrops/backdrop-time-chamber.webp';
import backdropSacredPlaza from '../assets/art/backdrops/backdrop-sacred-plaza.webp';
import backdropCanyonStorm from '../assets/art/backdrops/backdrop-canyon-storm.webp';
import backdropGoldenSky from '../assets/art/backdrops/backdrop-golden-sky.webp';
import backdropAlienCityEarthrise from '../assets/art/backdrops/backdrop-alien-city-earthrise.webp';
import backdropOrbit from '../assets/art/backdrops/backdrop-orbit.webp';
import backdropSeaCliffs from '../assets/art/backdrops/backdrop-sea-cliffs.webp';
import backdropFloatingRuins from '../assets/art/backdrops/backdrop-floating-ruins.webp';
import backdropRuinedCity from '../assets/art/backdrops/backdrop-ruined-city.webp';
import backdropTournamentDome from '../assets/art/backdrops/backdrop-tournament-dome.webp';
import backdropTournamentShattered from '../assets/art/backdrops/backdrop-tournament-shattered.webp';
import backdropEarthCrater from '../assets/art/backdrops/backdrop-earth-crater.webp';
import backdropReactorRoom from '../assets/art/backdrops/backdrop-reactor-room.webp';

// Metro resolves scouter/scouter-reference@3x.webp via the scale-stripped specifier.
import scouterRef3x from '../assets/art/scouter/scouter-reference.webp';
import calibrationSil from '../assets/art/scouter/calibration-silhouette.webp';

export interface LevelAssets {
  hero: ImageSourcePropType;
  boss: ImageSourcePropType;
  backdrop: ImageSourcePropType;
}

export type SceneBackdropName = 'time-chamber' | 'reactor-room';

/**
 * Relative file paths under `app/assets/art/` mirroring the static import map
 * so Jest can verify every asset file exists and is non-empty on disk.
 */
export const LEVEL_ASSET_PATHS: Record<
  number,
  { hero: string; boss: string; backdrop: string }
> = {
  1: {
    hero: 'heroes/hero-base.webp',
    boss: 'villains/villain-nappa.webp',
    backdrop: 'backdrops/backdrop-canyon-day.webp',
  },
  2: {
    hero: 'heroes/hero-kaioken.webp',
    boss: 'villains/villain-vegeta-armor.webp',
    backdrop: 'backdrops/backdrop-red-canyon-dusk.webp',
  },
  3: {
    hero: 'heroes/hero-false-ssj.webp',
    boss: 'villains/villain-namekian-armored.webp',
    backdrop: 'backdrops/backdrop-frozen-city.webp',
  },
  4: {
    hero: 'heroes/hero-ssj1.webp',
    boss: 'villains/villain-frieza-final.webp',
    backdrop: 'backdrops/backdrop-lava-plateau.webp',
  },
  5: {
    hero: 'heroes/hero-ssj-armor.webp',
    boss: 'villains/villain-cell.webp',
    backdrop: 'backdrops/backdrop-time-chamber.webp',
  },
  6: {
    hero: 'heroes/hero-super-kaioken.webp',
    boss: 'villains/villain-Pikkon.webp',
    backdrop: 'backdrops/backdrop-sacred-plaza.webp',
  },
  7: {
    hero: 'heroes/hero-ssj2.webp',
    boss: 'villains/villain-vegeta-dark.webp',
    backdrop: 'backdrops/backdrop-canyon-storm.webp',
  },
  8: {
    hero: 'heroes/hero-ssj3.webp',
    boss: 'villains/villain-buu.webp',
    backdrop: 'backdrops/backdrop-golden-sky.webp',
  },
  9: {
    hero: 'heroes/hero-ssj4.webp',
    boss: 'villains/villain-silver-warlord-a.webp',
    backdrop: 'backdrops/backdrop-alien-city-earthrise.webp',
  },
  10: {
    hero: 'heroes/hero-ssg.webp',
    boss: 'villains/villain-beerus.webp',
    backdrop: 'backdrops/backdrop-orbit.webp',
  },
  11: {
    hero: 'heroes/hero-ssb.webp',
    boss: 'villains/villain-frieza-golden.webp',
    backdrop: 'backdrops/backdrop-sea-cliffs.webp',
  },
  12: {
    hero: 'heroes/hero-ssb-kaioken.webp',
    boss: 'villains/villain-hit.webp',
    backdrop: 'backdrops/backdrop-floating-ruins.webp',
  },
  13: {
    hero: 'heroes/hero-ssb-outline.webp',
    boss: 'villains/villain-zamasu-fused.webp',
    backdrop: 'backdrops/backdrop-ruined-city.webp',
  },
  14: {
    hero: 'heroes/hero-ui-sign.webp',
    boss: 'villains/villain-kefla.webp',
    backdrop: 'backdrops/backdrop-tournament-dome.webp',
  },
  15: {
    hero: 'heroes/hero-ui-mastered.webp',
    boss: 'villains/villain-jiren-a.webp',
    backdrop: 'backdrops/backdrop-tournament-shattered.webp',
  },
  16: {
    hero: 'heroes/hero-ui-avatar.webp',
    boss: 'villains/villain-moro.webp',
    backdrop: 'backdrops/backdrop-earth-crater.webp',
  },
};

const LEVEL_ASSETS: Record<number, LevelAssets> = {
  1: { hero: heroBase, boss: villainNappa, backdrop: backdropCanyonDay },
  2: { hero: heroKaioken, boss: villainVegetaArmor, backdrop: backdropRedCanyonDusk },
  3: { hero: heroFalseSsj, boss: villainNamekianArmored, backdrop: backdropFrozenCity },
  4: { hero: heroSsj1, boss: villainFriezaFinal, backdrop: backdropLavaPlateau },
  5: { hero: heroSsjArmor, boss: villainCell, backdrop: backdropTimeChamber },
  6: { hero: heroSuperKaioken, boss: villainPikkon, backdrop: backdropSacredPlaza },
  7: { hero: heroSsj2, boss: villainVegetaDark, backdrop: backdropCanyonStorm },
  8: { hero: heroSsj3, boss: villainBuu, backdrop: backdropGoldenSky },
  9: { hero: heroSsj4, boss: villainSilverWarlordA, backdrop: backdropAlienCityEarthrise },
  10: { hero: heroSsg, boss: villainBeerus, backdrop: backdropOrbit },
  11: { hero: heroSsb, boss: villainFriezaGolden, backdrop: backdropSeaCliffs },
  12: { hero: heroSsbKaioken, boss: villainHit, backdrop: backdropFloatingRuins },
  13: { hero: heroSsbOutline, boss: villainZamasuFused, backdrop: backdropRuinedCity },
  14: { hero: heroUiSign, boss: villainKefla, backdrop: backdropTournamentDome },
  15: { hero: heroUiMastered, boss: villainJirenA, backdrop: backdropTournamentShattered },
  16: { hero: heroUiAvatar, boss: villainMoro, backdrop: backdropEarthCrater },
};

const SCENE_BACKDROPS: Record<SceneBackdropName, ImageSourcePropType> = {
  'time-chamber': backdropTimeChamber,
  'reactor-room': backdropReactorRoom,
};

export const heroPoseAssets = {
  rest: heroRest,
  attackBeam: heroAttackBeam,
  fatigued: heroFatigued,
};

export const scouterEyepieceAsset: ImageSourcePropType = scouterRef3x;
export const calibrationSilhouetteAsset: ImageSourcePropType = calibrationSil;

export function assetsFor(level: number): LevelAssets {
  const entry = LEVEL_ASSETS[level];
  if (!entry) {
    throw new RangeError(`Expected level in range 1..16, received ${level}`);
  }
  return entry;
}

export function sceneBackdrop(name: SceneBackdropName): ImageSourcePropType {
  return SCENE_BACKDROPS[name];
}
