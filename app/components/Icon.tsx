import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colors } from './theme';

export type IconName =
  | 'home'
  | 'arena'
  | 'scouter'
  | 'lock'
  | 'check'
  | 'skull'
  | 'train'
  | 'scan'
  | 'log'
  | 'me'
  | 'alert'
  | 'close'
  | 'back'
  | 'timer'
  | 'heart'
  | 'bolt'
  | 'speaker'
  | 'speaker-off'
  | 'gear';

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  testID?: string;
}

export const ICON_NAMES: ReadonlyArray<IconName> = [
  'home',
  'arena',
  'scouter',
  'lock',
  'check',
  'skull',
  'train',
  'scan',
  'log',
  'me',
  'alert',
  'close',
  'back',
  'timer',
  'heart',
  'bolt',
  'speaker',
  'speaker-off',
  'gear',
];

function renderIconGeometry(
  name: IconName,
  stroke: string,
  strokeWidth: number
): React.JSX.Element {
  const sp = {
    fill: 'none',
    stroke,
    strokeWidth,
    strokeLinecap: 'square' as const,
  };

  switch (name) {
    case 'home':
      return (
        <>
          <Path d="M3 10l7-7 7 7M5 8v9h10V8" {...sp} />
          <Path d="M8 17v-5h4v5" {...sp} />
        </>
      );
    case 'arena':
      return (
        <Path
          d="M3 3l9 9M17 3l-9 9M2 14l4 4M18 14l-4 4M5 13l2 2M15 13l-2 2"
          {...sp}
        />
      );
    case 'scouter':
      return (
        <G transform="translate(10 10) scale(1.12) rotate(-10) translate(-10.2 -10.5)">
          <Path d="M1.5 7.5h8v7h-8z" {...sp} />
          <Path d="M9.5 9.5h3.5v3h-3.5" {...sp} />
          <Path d="M13 4.5h4l2 2v8l-2 2h-4z" {...sp} />
          <Path d="M15 7.5h1.5v6H15z" {...sp} />
          <Path d="M3.5 10l1.5 1-1.5 1z" {...sp} />
          <Path d="M6.5 10.5h1" {...sp} />
        </G>
      );
    case 'lock':
      return (
        <>
          <Rect x={4} y={9} width={12} height={9} {...sp} />
          <Path d="M7 9V6a3 3 0 0 1 6 0v3" {...sp} />
        </>
      );
    case 'check':
      return <Path d="M4 10l4 4 8-8" {...sp} />;
    case 'skull':
      return (
        <>
          <Path d="M4 9a6 6 0 0 1 12 0v4h-2v3H6v-3H4z" {...sp} />
          <Path d="M8 10h1M11 10h1" {...sp} />
        </>
      );
    case 'train':
      return <Path d="M2 8v4M18 8v4M5 6v8M15 6v8M5 10h10" {...sp} />;
    case 'scan':
      return (
        <>
          <Circle cx={10} cy={10} r={7} {...sp} />
          <Path d="M10 1v4M10 15v4M1 10h4M15 10h4" {...sp} />
        </>
      );
    case 'log':
      return <Path d="M3 17V9M8 17V4M13 17v-6M18 17V7" {...sp} />;
    case 'me':
      return (
        <>
          <Rect x={6} y={2} width={8} height={8} {...sp} />
          <Path d="M2 18v-3h16v3" {...sp} />
        </>
      );
    case 'alert':
      return (
        <>
          <Path d="M10 2l8 15H2z" {...sp} />
          <Path d="M10 8v4M10 14v1" {...sp} />
        </>
      );
    case 'close':
      return <Path d="M4 4l12 12M16 4L4 16" {...sp} />;
    case 'back':
      return <Path d="M12 3l-7 7 7 7" {...sp} />;
    case 'timer':
      return (
        <>
          <Circle cx={10} cy={11} r={7} {...sp} />
          <Path d="M10 7v4l3 2M8 1h4" {...sp} />
        </>
      );
    case 'heart':
      return <Path d="M10 17L3 10V6l3-3 4 3 4-3 3 3v4z" {...sp} />;
    case 'bolt':
      return <Path d="M11 1L4 11h5l-1 8 7-10h-5z" {...sp} />;
    case 'speaker':
      return (
        <>
          <Path d="M3 7h3l4-4v14l-4-4H3z" {...sp} />
          <Path d="M13 7v6M16 5v10" {...sp} />
        </>
      );
    case 'speaker-off':
      return (
        <>
          <Path d="M3 7h3l4-4v14l-4-4H3z" {...sp} />
          <Path d="M13 7l5 6M18 7l-5 6" {...sp} />
        </>
      );
    case 'gear':
      return (
        <>
          <Circle cx={10} cy={10} r={3} {...sp} />
          <Circle cx={10} cy={10} r={6} {...sp} />
          <Path
            d="M10 1v3M10 16v3M1 10h3M16 10h3M3.6 3.6l2.1 2.1M14.3 14.3l2.1 2.1M16.4 3.6l-2.1 2.1M5.7 14.3l-2.1 2.1"
            {...sp}
          />
        </>
      );
  }
}

export function Icon({
  name,
  size = 20,
  color = colors.ink,
  strokeWidth = 1.5,
  testID,
}: IconProps): React.JSX.Element {
  return (
    <Svg
      testID={testID}
      width={size}
      height={size}
      viewBox="0 0 20 20"
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      {renderIconGeometry(name, color, strokeWidth)}
    </Svg>
  );
}

export interface MarkProps {
  size?: number;
  color?: string;
  testID?: string;
}

export const LOCK_ON_S_PATH =
  'M136 8 L136 56 L56 56 L56 104 L248 104 L248 232 L232 232 L232 248 L120 248 L120 200 L200 200 L200 152 L8 152 L8 24 L24 24 L24 8 Z M8 248 L8 184 L56 184 L56 200 L88 200 L88 248 Z M248 8 L248 72 L200 72 L200 56 L168 56 L168 8 Z';

export function Mark({
  size = 24,
  color = colors['saiyan-gold'],
  testID,
}: MarkProps): React.JSX.Element {
  return (
    <Svg
      testID={testID}
      width={size}
      height={size}
      viewBox="0 0 256 256"
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Path d={LOCK_ON_S_PATH} fill={color} />
    </Svg>
  );
}
