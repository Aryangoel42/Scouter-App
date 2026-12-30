import { Platform, type TextStyle } from 'react-native';
import resolved from './tokens.resolved.json';

export const colors = resolved.colors;
export const OBSIDIAN = colors.obsidian;

export const spacing = resolved.spacing;
export const radius = resolved.radius;
export const bevels = {
  md: resolved.bevels['bevel-md'],
  sm: resolved.bevels['bevel-sm'],
} as const;
export const strokes = {
  hud: resolved.strokes['stroke-hud'],
  hair: resolved.strokes['stroke-hair'],
} as const;
export const scanline = {
  pitch: resolved.scanline['scanline-pitch'],
  weight: resolved.scanline['scanline-weight'],
} as const;
export const opacity = {
  backdropScreen: resolved.opacity['backdrop-screen'],
  backdropPanel: resolved.opacity['backdrop-panel'],
  backdropFull: resolved.opacity['backdrop-full'],
} as const;

export const glows = resolved.shadow;

export const fontFamilies = {
  pixel: 'PressStart2P_400Regular',
  body: 'SpaceMono_400Regular',
  telemetryRegular: 'JetBrainsMono_400Regular',
  telemetryMedium: 'JetBrainsMono_500Medium',
  telemetryBold: 'JetBrainsMono_700Bold',
} as const;

export type FontFamilyKey = 'pixel' | 'body' | 'telemetry';

export interface ScouterTextToken {
  style: TextStyle;
  allowFontScaling: boolean;
  maxFontSizeMultiplier?: number;
}

function telemetryFontForWeight(weight: string): string {
  if (weight === '700') return fontFamilies.telemetryBold;
  if (weight === '500') return fontFamilies.telemetryMedium;
  return fontFamilies.telemetryRegular;
}

function fontFor(family: FontFamilyKey, weight: string): string {
  if (family === 'pixel') return fontFamilies.pixel;
  if (family === 'body') return fontFamilies.body;
  return telemetryFontForWeight(weight);
}

type TypeTokenName = keyof typeof resolved.typeStyles;

function buildTextToken(name: TypeTokenName): ScouterTextToken {
  const def = resolved.typeStyles[name];
  const family = def.family as FontFamilyKey;
  const isPixel = family === 'pixel';
  const isTelemetry = family === 'telemetry';

  const style: TextStyle = {
    fontFamily: fontFor(family, def.fontWeight),
    fontSize: def.fontSize,
    lineHeight: def.lineHeight,
    ...(Platform.OS === 'android'
      ? {}
      : { fontWeight: def.fontWeight as TextStyle['fontWeight'] }),
  };

  if ('letterSpacing' in def && typeof def.letterSpacing === 'number') {
    style.letterSpacing = def.letterSpacing;
  }

  if (isTelemetry) {
    style.fontVariant = ['tabular-nums'];
  }

  if (isPixel) {
    return { style, allowFontScaling: false };
  }

  return { style, allowFontScaling: true, maxFontSizeMultiplier: 1.3 };
}

export const textStyleByToken: Record<TypeTokenName, ScouterTextToken> = {
  'pixel-display': buildTextToken('pixel-display'),
  'pixel-title': buildTextToken('pixel-title'),
  'pixel-label': buildTextToken('pixel-label'),
  'pixel-micro': buildTextToken('pixel-micro'),
  body: buildTextToken('body'),
  'body-sm': buildTextToken('body-sm'),
  'telemetry-xl': buildTextToken('telemetry-xl'),
  'telemetry-lg': buildTextToken('telemetry-lg'),
  telemetry: buildTextToken('telemetry'),
  'telemetry-sm': buildTextToken('telemetry-sm'),
};

export const textStyles = {
  pixelDisplay: textStyleByToken['pixel-display'],
  pixelTitle: textStyleByToken['pixel-title'],
  pixelLabel: textStyleByToken['pixel-label'],
  pixelMicro: textStyleByToken['pixel-micro'],
  body: textStyleByToken.body,
  bodySm: textStyleByToken['body-sm'],
  telemetryXl: textStyleByToken['telemetry-xl'],
  telemetryLg: textStyleByToken['telemetry-lg'],
  telemetry: textStyleByToken.telemetry,
  telemetrySm: textStyleByToken['telemetry-sm'],
} as const;
