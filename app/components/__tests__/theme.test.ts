import resolved from '../tokens.resolved.json';
import {
  colors,
  spacing,
  bevels,
  strokes,
  scanline,
  opacity,
  glows,
  textStyles,
  textStyleByToken,
} from '../theme';

describe('theme parity with tokens.resolved.json', () => {
  it('exposes every resolved color including gold-500-a20 -> partial-fill', () => {
    expect(colors).toEqual(resolved.colors);
    expect(colors['gold-500-a20']).toBe('rgba(243, 195, 4, 0.2)');
    expect(colors['partial-fill']).toBe('rgba(243, 195, 4, 0.2)');
  });

  it('matches spacing, bevels, strokes, scanline, opacity, and glows', () => {
    expect(spacing).toEqual(resolved.spacing);
    expect(bevels.md).toBe(resolved.bevels['bevel-md']);
    expect(bevels.sm).toBe(resolved.bevels['bevel-sm']);
    expect(strokes.hud).toBe(resolved.strokes['stroke-hud']);
    expect(strokes.hair).toBe(resolved.strokes['stroke-hair']);
    expect(scanline.pitch).toBe(resolved.scanline['scanline-pitch']);
    expect(scanline.weight).toBe(resolved.scanline['scanline-weight']);
    expect(opacity.backdropScreen).toBe(resolved.opacity['backdrop-screen']);
    expect(opacity.backdropPanel).toBe(resolved.opacity['backdrop-panel']);
    expect(opacity.backdropFull).toBe(resolved.opacity['backdrop-full']);
    expect(glows).toEqual(resolved.shadow);
  });

  it('matches every typography style token', () => {
    const tokenNames = Object.keys(resolved.typeStyles) as Array<keyof typeof resolved.typeStyles>;
    for (const name of tokenNames) {
      const expected = resolved.typeStyles[name];
      const actual = textStyleByToken[name];
      expect(actual.style.fontSize).toBe(expected.fontSize);
      expect(actual.style.lineHeight).toBe(expected.lineHeight);
      expect(actual.style.fontWeight).toBe(expected.fontWeight);
      if ('letterSpacing' in expected && typeof expected.letterSpacing === 'number') {
        expect(actual.style.letterSpacing).toBe(expected.letterSpacing);
      }
    }
  });

  it('disables OS font scaling for pixel-* and caps body/telemetry at 1.3 (T7)', () => {
    const pixelTokens = [
      textStyles.pixelDisplay,
      textStyles.pixelTitle,
      textStyles.pixelLabel,
      textStyles.pixelMicro,
    ];
    for (const tok of pixelTokens) {
      expect(tok.allowFontScaling).toBe(false);
    }

    const bodyTokens = [textStyles.body, textStyles.bodySm];
    for (const tok of bodyTokens) {
      expect(tok.allowFontScaling).toBe(true);
      expect(tok.maxFontSizeMultiplier).toBe(1.3);
    }

    const telemetryTokens = [
      textStyles.telemetryXl,
      textStyles.telemetryLg,
      textStyles.telemetry,
      textStyles.telemetrySm,
    ];
    for (const tok of telemetryTokens) {
      expect(tok.allowFontScaling).toBe(true);
      expect(tok.maxFontSizeMultiplier).toBe(1.3);
      expect(tok.style.fontVariant).toEqual(['tabular-nums']);
    }
  });
});
