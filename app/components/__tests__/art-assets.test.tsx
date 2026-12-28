import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { Image } from 'react-native';
import {
  LEVEL_ASSET_PATHS,
  assetsFor,
  sceneBackdrop,
  scouterEyepieceAsset,
  calibrationSilhouetteAsset,
} from '../assets';
import { Backdrop, resolveBackdropOpacity } from '../Backdrop';
import { HeroStage } from '../HeroStage';
import { Badge } from '../Badge';
import { opacity } from '../theme';

type AnyEl = React.ReactElement<Record<string, unknown>>;

function flatten(node: React.ReactNode, out: AnyEl[] = []): AnyEl[] {
  if (!node) return out;
  if (Array.isArray(node)) {
    for (const c of node) flatten(c, out);
    return out;
  }
  if (React.isValidElement(node)) {
    const el = node as AnyEl;
    out.push(el);
    flatten(el.props.children as React.ReactNode, out);
  }
  return out;
}

describe('art asset map (Stage 5.8)', () => {
  const artRoot = path.resolve(__dirname, '..', '..', 'assets', 'art');

  it('maps all 16 levels to 3 existing non-empty files on disk', () => {
    for (let level = 1; level <= 16; level++) {
      const paths = LEVEL_ASSET_PATHS[level];
      expect(paths).toBeDefined();
      for (const rel of [paths!.hero, paths!.boss, paths!.backdrop]) {
        const full = path.join(artRoot, rel);
        expect(fs.existsSync(full)).toBe(true);
        expect(fs.statSync(full).size).toBeGreaterThan(0);
      }

      const loaded = assetsFor(level);
      expect(loaded.hero).toBeDefined();
      expect(loaded.boss).toBeDefined();
      expect(loaded.backdrop).toBeDefined();
    }
  });

  it('throws RangeError for levels outside 1..16', () => {
    expect(() => assetsFor(0)).toThrow(RangeError);
    expect(() => assetsFor(17)).toThrow(RangeError);
  });

  it('exposes scene backdrops and scouter reference assets', () => {
    expect(sceneBackdrop('time-chamber')).toBeDefined();
    expect(sceneBackdrop('reactor-room')).toBeDefined();
    expect(scouterEyepieceAsset).toBeDefined();
    expect(calibrationSilhouetteAsset).toBeDefined();
  });
});

describe('Backdrop', () => {
  it('applies exact theme opacity tokens for each variant', () => {
    expect(resolveBackdropOpacity('screen')).toBe(opacity.backdropScreen);
    expect(resolveBackdropOpacity('panel')).toBe(opacity.backdropPanel);
    expect(resolveBackdropOpacity('splash')).toBe(opacity.backdropFull);
    expect(resolveBackdropOpacity('alert')).toBe(opacity.backdropScreen);
  });

  it('renders non-interactive hidden backdrop with alert wash', () => {
    const el = Backdrop({
      source: sceneBackdrop('time-chamber'),
      variant: 'alert',
    }) as AnyEl;
    expect(el.props.pointerEvents).toBe('none');
    expect(el.props.accessibilityElementsHidden).toBe(true);
    const els = flatten(el);
    expect(els.some((c) => c.type === Image)).toBe(true);
    expect(els.some((c) => c.props.testID === 'backdrop-scrim')).toBe(true);
  });
});

describe('HeroStage', () => {
  it('renders normal badge and form accessibility label', () => {
    const el = HeroStage({
      level: 8,
      formShort: 'SSJ 3',
      formFull: 'Super Saiyan 3',
      heroSource: assetsFor(8).hero,
    }) as AnyEl;
    const els = flatten(el);
    const badge = els.find((c) => c.type === Badge);
    expect(badge?.props.label).toBe('LV 8 · SSJ 3');
    expect(badge?.props.tone).toBe('gold');
    const sprite = els.find((c) => c.props.testID === 'hero-stage-sprite');
    expect(sprite?.props.accessibilityLabel).toBe('Super Saiyan 3, level 8');
    expect(els.some((c) => c.props.testID === 'hero-stage-fatigue-aura')).toBe(false);
  });

  it('renders crimson fatigue aura and handles reducedMotion', () => {
    const el = HeroStage({
      level: 8,
      formShort: 'SSJ 3',
      formFull: 'Super Saiyan 3',
      heroSource: assetsFor(8).hero,
      fatigued: true,
      reducedMotion: true,
    }) as AnyEl;
    const els = flatten(el);
    const badge = els.find((c) => c.type === Badge);
    expect(badge?.props.tone).toBe('crimson');
    const sprite = els.find((c) => c.props.testID === 'hero-stage-sprite');
    expect(sprite?.props.accessibilityLabel).toBe('Super Saiyan 3, level 8, fatigued');
    expect(els.some((c) => c.props.testID === 'hero-stage-fatigue-aura')).toBe(true);
  });
});
