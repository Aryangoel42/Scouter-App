import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChamferBox } from './ChamferBox';
import { bevels, colors, spacing, strokes, textStyles } from './theme';

export type RoadmapRowState = 'cleared' | 'skipped' | 'current' | 'locked';

export interface RoadmapLevelItem {
  level: number;
  formName: string;
  bossName: string;
  state: RoadmapRowState;
  skills: ReadonlyArray<string>;
  graduationBenchmark: string;
}

export interface LevelRoadmapProps {
  levels: ReadonlyArray<RoadmapLevelItem>;
  initialExpandedLevel?: number | null;
  testID?: string;
}

const STATE_WORD: Record<RoadmapRowState, string> = {
  cleared: 'CLEARED',
  skipped: 'SKIPPED',
  current: 'CURRENT',
  locked: 'LOCKED',
};

function padTwo(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function LevelRoadmap({
  levels,
  initialExpandedLevel = null,
  testID,
}: LevelRoadmapProps): React.JSX.Element {
  const [expandedLevel, setExpandedLevel] = useState<number | null>(
    initialExpandedLevel
  );

  const toggleLevel = (lv: number): void => {
    setExpandedLevel((prev) => (prev === lv ? null : lv));
  };

  return (
    <View testID={testID ?? 'level-roadmap'} style={styles.list}>
      {levels.map((item) => {
        const isExpanded = expandedLevel === item.level;
        const edgeColor =
          item.state === 'current'
            ? colors['card-edge-active']
            : item.state === 'cleared'
              ? colors['scouter-green']
              : item.state === 'skipped'
                ? colors['ink-muted']
                : colors['scouter-green-dim'];

        const stateColor =
          item.state === 'current'
            ? colors['saiyan-gold']
            : item.state === 'cleared'
              ? colors['scouter-green']
              : colors['ink-muted'];

        const nameColor =
          item.state === 'locked' ? colors['ink-muted'] : colors.ink;

        return (
          <ChamferBox
            key={`roadmap-lv-${item.level}`}
            testID={`roadmap-row-${item.level}`}
            bevel={bevels.sm}
            edgeColor={edgeColor}
            fillColor={colors['slate-glass']}
            edgeWidth={item.state === 'current' ? strokes.hud : strokes.hair}
          >
            <Pressable
              testID={`roadmap-toggle-${item.level}`}
              accessibilityRole="button"
              accessibilityLabel={`Level ${item.level}, ${item.formName}, ${STATE_WORD[item.state]}`}
              accessibilityState={{ expanded: isExpanded }}
              onPress={() => toggleLevel(item.level)}
              style={styles.rowHeader}
            >
              <Text
                allowFontScaling={textStyles.pixelMicro.allowFontScaling}
                style={[textStyles.pixelMicro.style, { color: stateColor }]}
              >
                {`L${padTwo(item.level)}`}
              </Text>
              <Text
                allowFontScaling={textStyles.pixelMicro.allowFontScaling}
                numberOfLines={1}
                style={[
                  textStyles.pixelMicro.style,
                  styles.formName,
                  { color: nameColor },
                ]}
              >
                {item.formName.toUpperCase()}
              </Text>
              <Text
                allowFontScaling={textStyles.telemetrySm.allowFontScaling}
                maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
                style={[textStyles.telemetrySm.style, { color: stateColor }]}
              >
                {STATE_WORD[item.state]}
              </Text>
              <Text style={[textStyles.telemetrySm.style, styles.chev]}>
                {isExpanded ? '▴' : '▾'}
              </Text>
            </Pressable>

            {isExpanded ? (
              <View
                testID={`roadmap-body-${item.level}`}
                style={styles.rowBody}
              >
                <Text
                  allowFontScaling={textStyles.telemetrySm.allowFontScaling}
                  maxFontSizeMultiplier={textStyles.telemetrySm.maxFontSizeMultiplier}
                  style={[textStyles.telemetrySm.style, styles.bossLine]}
                >
                  {`Boss: ${item.bossName}`}
                </Text>
                {item.skills.map((skill, sIdx) => (
                  <Text
                    key={`lv-${item.level}-skill-${sIdx}`}
                    allowFontScaling={textStyles.bodySm.allowFontScaling}
                    maxFontSizeMultiplier={textStyles.bodySm.maxFontSizeMultiplier}
                    style={[textStyles.bodySm.style, styles.skillLine]}
                  >
                    {`▸ ${skill}`}
                  </Text>
                ))}
                <Text
                  allowFontScaling={textStyles.bodySm.allowFontScaling}
                  maxFontSizeMultiplier={textStyles.bodySm.maxFontSizeMultiplier}
                  style={[textStyles.bodySm.style, styles.benchmark]}
                >
                  {`Graduation: ${item.graduationBenchmark}`}
                </Text>
              </View>
            ) : null}
          </ChamferBox>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 6,
  },
  rowHeader: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing['space-3'],
    gap: spacing['space-2'],
  },
  formName: {
    flex: 1,
  },
  chev: {
    color: colors['ink-muted'],
  },
  rowBody: {
    paddingHorizontal: spacing['space-3'],
    paddingBottom: spacing['space-3'],
    gap: 4,
    borderTopWidth: strokes.hair,
    borderTopColor: colors['scouter-green-dim'],
    paddingTop: spacing['space-2'],
  },
  bossLine: {
    color: colors['kaioken-crimson'],
  },
  skillLine: {
    color: colors.ink,
  },
  benchmark: {
    color: colors['ink-muted'],
    marginTop: 2,
  },
});
