import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors, spacing, strokes, textStyles } from './theme';

export type VisorState = 'calibrating' | 'scanning' | 'locked';

export interface VisorVectorNode {
  key: string;
  label: string;
  level: number;
}

export interface ScouterVisorProps {
  state: VisorState;
  powerValue: number;
  statusText: string;
  formText: string;
  targetLevel: number;
  nodes: readonly [
    VisorVectorNode,
    VisorVectorNode,
    VisorVectorNode,
    VisorVectorNode,
  ];
  silhouetteSource?: ImageSourcePropType;
  silhouetteAlt?: string;
  reducedMotion?: boolean;
  testID?: string;
}

function padTwo(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function formatNumber(n: number): string {
  const rounded = Math.round(n);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}${String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

export function ScouterVisor({
  state,
  powerValue,
  statusText,
  formText,
  targetLevel,
  nodes,
  silhouetteSource,
  silhouetteAlt = 'Calibration fighter silhouette',
  reducedMotion = false,
  testID,
}: ScouterVisorProps): React.JSX.Element {
  const isLocked = state === 'locked';
  const isScanning = state === 'scanning' && !reducedMotion;

  const arrowShift = isLocked ? 10 : isScanning ? 6 : 0;

  return (
    <View
      testID={testID ?? 'scouter-visor'}
      style={[styles.visor, isLocked ? styles.visorLocked : undefined]}
    >
      {/* Top telemetry row */}
      <View style={styles.topRow}>
        <View>
          <Svg
            width={64}
            height={14}
            viewBox="0 0 64 14"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Rect x={0} y={2} width={10} height={10} fill={colors['scouter-green']} />
            <Rect x={14} y={4} width={6} height={6} fill={colors['scouter-green']} />
            <Rect x={24} y={2} width={14} height={4} fill={colors['scouter-green']} />
            <Rect x={24} y={8} width={8} height={4} fill={colors['scouter-green']} />
            <Rect x={42} y={2} width={4} height={10} fill={colors['scouter-green']} />
            <Rect x={50} y={5} width={14} height={4} fill={colors['scouter-green']} />
          </Svg>
          <Text
            testID="visor-status"
            accessibilityLiveRegion="polite"
            allowFontScaling={textStyles.telemetrySm.allowFontScaling}
            maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
            style={[
              textStyles.telemetrySm.style,
              isLocked ? styles.statusLocked : styles.statusIdle,
            ]}
          >
            {statusText}
          </Text>
        </View>

        <View style={styles.powerWrap}>
          <Text
            allowFontScaling={textStyles.telemetrySm.allowFontScaling}
            maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
            style={[textStyles.telemetrySm.style, styles.powerLabel]}
          >
            POWER
          </Text>
          <Text
            testID="visor-power"
            accessibilityLiveRegion="polite"
            allowFontScaling={textStyles.telemetryLg.allowFontScaling}
            maxFontSizeMultiplier={textStyles.telemetryLg.maxFontSizeMultiplier}
            style={[textStyles.telemetryLg.style, styles.powerNum]}
          >
            {formatNumber(powerValue)}
          </Text>
        </View>
      </View>

      {/* Center stage: 4 outer-margin nodes + 200px lock zone */}
      <View style={styles.stage}>
        <View style={styles.sideCol}>
          <View style={styles.nodeLeft}>
            <Text style={[textStyles.telemetrySm.style, styles.nodeKey]}>
              {nodes[0].label}
            </Text>
            <Text style={[textStyles.pixelMicro.style, styles.nodeVal]}>
              {`LV ${padTwo(nodes[0].level)}`}
            </Text>
          </View>
          <View style={styles.nodeLeft}>
            <Text style={[textStyles.telemetrySm.style, styles.nodeKey]}>
              {nodes[1].label}
            </Text>
            <Text style={[textStyles.pixelMicro.style, styles.nodeVal]}>
              {`LV ${padTwo(nodes[1].level)}`}
            </Text>
          </View>
        </View>

        <View testID="visor-lock-zone" style={styles.lockZone}>
          {silhouetteSource ? (
            <Image
              source={silhouetteSource}
              accessible
              accessibilityLabel={silhouetteAlt}
              resizeMode="contain"
              style={styles.silhouette}
            />
          ) : (
            <View
              accessible
              accessibilityLabel={silhouetteAlt}
              style={styles.silhouettePlaceholder}
            />
          )}

          {/* Left gold lock arrow */}
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.arrowLeft, { left: arrowShift }]}
          >
            <Svg width={16} height={16} viewBox="0 0 16 16">
              <Path d="M2 2l12 6-12 6z" fill={colors['saiyan-gold']} />
            </Svg>
          </View>

          {/* Right gold lock arrow */}
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.arrowRight, { right: arrowShift }]}
          >
            <Svg width={16} height={16} viewBox="0 0 16 16">
              <Path d="M14 2L2 8l12 6z" fill={colors['saiyan-gold']} />
            </Svg>
          </View>

          {/* Bottom gold lock arrow */}
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.arrowBottom, { bottom: Math.round(arrowShift / 3) }]}
          >
            <Svg width={16} height={16} viewBox="0 0 16 16">
              <Path d="M2 14L8 2l6 12z" fill={colors['saiyan-gold']} />
            </Svg>
          </View>

          {/* Center '?' or locked level */}
          <Text
            testID="visor-center-label"
            allowFontScaling={false}
            style={[
              textStyles.pixelDisplay.style,
              styles.centerLabel,
              isLocked ? styles.centerLocked : undefined,
            ]}
          >
            {isLocked ? `L${targetLevel}` : '?'}
          </Text>
        </View>

        <View style={styles.sideCol}>
          <View style={styles.nodeRight}>
            <Text style={[textStyles.telemetrySm.style, styles.nodeKey]}>
              {nodes[2].label}
            </Text>
            <Text style={[textStyles.pixelMicro.style, styles.nodeVal]}>
              {`LV ${padTwo(nodes[2].level)}`}
            </Text>
          </View>
          <View style={styles.nodeRight}>
            <Text style={[textStyles.telemetrySm.style, styles.nodeKey]}>
              {nodes[3].label}
            </Text>
            <Text style={[textStyles.pixelMicro.style, styles.nodeVal]}>
              {`LV ${padTwo(nodes[3].level)}`}
            </Text>
          </View>
        </View>
      </View>

      {/* Bottom bar */}
      <View style={styles.bottomBar}>
        <Text
          allowFontScaling={textStyles.telemetrySm.allowFontScaling}
          maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
          style={[textStyles.telemetrySm.style, styles.barState]}
        >
          {isLocked ? 'TARGET LOCKED' : isScanning ? 'SCANNING' : 'CALIBRATING'}
        </Text>
        <Text
          testID="visor-form"
          accessibilityLiveRegion="polite"
          allowFontScaling={textStyles.pixelMicro.allowFontScaling}
          style={[textStyles.pixelMicro.style, styles.formLabel]}
        >
          {formText}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  visor: {
    minHeight: 300,
    paddingHorizontal: spacing['space-4'],
    paddingTop: spacing['space-3'],
    paddingBottom: spacing['space-3'],
    backgroundColor: colors['visor-deep'],
    borderBottomWidth: strokes.hud,
    borderBottomColor: colors['scouter-green'],
    justifyContent: 'space-between',
    gap: spacing['space-2'],
  },
  visorLocked: {
    borderBottomColor: colors['saiyan-gold'],
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing['space-3'],
  },
  statusIdle: {
    color: colors['ink-muted'],
    marginTop: 4,
  },
  statusLocked: {
    color: colors['saiyan-gold'],
    marginTop: 4,
  },
  powerWrap: {
    alignItems: 'flex-end',
  },
  powerLabel: {
    color: colors['ink-muted'],
  },
  powerNum: {
    color: colors['saiyan-gold'],
    fontWeight: '700',
  },
  stage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 200,
  },
  sideCol: {
    width: 72,
    height: 180,
    justifyContent: 'space-between',
    paddingVertical: spacing['space-2'],
  },
  nodeLeft: {
    backgroundColor: colors['slate-glass'],
    borderLeftWidth: 2,
    borderLeftColor: colors['scouter-green'],
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  nodeRight: {
    backgroundColor: colors['slate-glass'],
    borderRightWidth: 2,
    borderRightColor: colors['scouter-green'],
    paddingHorizontal: 6,
    paddingVertical: 4,
    alignItems: 'flex-end',
  },
  nodeKey: {
    color: colors['ink-muted'],
    fontSize: 12,
  },
  nodeVal: {
    color: colors['scouter-green'],
    marginTop: 2,
  },
  lockZone: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    backgroundColor: colors['visor-tint'],
  },
  silhouette: {
    width: 140,
    height: 184,
  },
  silhouettePlaceholder: {
    width: 120,
    height: 168,
    borderWidth: strokes.hair,
    borderColor: colors['scouter-green-dim'],
    backgroundColor: colors['obsidian'],
    opacity: 0.45,
  },
  arrowLeft: {
    position: 'absolute',
    top: 92,
  },
  arrowRight: {
    position: 'absolute',
    top: 92,
  },
  arrowBottom: {
    position: 'absolute',
    alignSelf: 'center',
  },
  centerLabel: {
    position: 'absolute',
    color: colors['saiyan-gold'],
    fontSize: 24,
    lineHeight: 28,
  },
  centerLocked: {
    fontSize: 20,
    lineHeight: 24,
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: strokes.hair,
    borderTopColor: colors['scouter-green-dim'],
  },
  barState: {
    color: colors['scouter-green'],
  },
  formLabel: {
    color: colors['saiyan-gold'],
  },
});
