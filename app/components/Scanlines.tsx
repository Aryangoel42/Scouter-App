import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import { colors, scanline } from './theme';

export const SCANLINE_PATTERN_ID = 'scouter-scanlines';

function ScanlinesBase(): React.JSX.Element {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFillObject}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id={SCANLINE_PATTERN_ID}
            width={scanline.pitch}
            height={scanline.pitch}
            patternUnits="userSpaceOnUse"
          >
            <Rect
              x={0}
              y={0}
              width={scanline.pitch}
              height={scanline.weight}
              fill={colors.scanline}
            />
          </Pattern>
        </Defs>
        <Rect
          x={0}
          y={0}
          width="100%"
          height="100%"
          fill={`url(#${SCANLINE_PATTERN_ID})`}
        />
      </Svg>
    </View>
  );
}

export const Scanlines = React.memo(ScanlinesBase);
