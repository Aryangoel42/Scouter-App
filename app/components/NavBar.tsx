import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Icon, type IconName } from './Icon';
import { colors, spacing, strokes } from './theme';
import { Txt, type TxtColor } from './Txt';

export type NavTabKey = 'home' | 'arena' | 'scouter';
export type ArenaTabState = 'locked' | 'ready' | 'active';

export interface NavBarProps {
  activeTab: NavTabKey;
  arenaState?: ArenaTabState;
  onSelectTab: (tab: NavTabKey) => void;
  reducedMotion?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function arenaAccessibilityLabel(arenaState: ArenaTabState): string {
  if (arenaState === 'locked') return 'Arena, locked';
  if (arenaState === 'ready') return 'Arena, boss ready';
  return 'Arena, active';
}

function tabIconName(tab: NavTabKey, arenaState: ArenaTabState): IconName {
  if (tab === 'arena' && arenaState === 'locked') return 'lock';
  return tab;
}

function tabColor(
  tab: NavTabKey,
  isCurrent: boolean,
  arenaState: ArenaTabState
): TxtColor {
  if (isCurrent) return 'nav-active';
  if (tab === 'arena' && arenaState === 'ready') return 'saiyan-gold';
  return 'nav-idle';
}

export function NavBar({
  activeTab,
  arenaState = 'locked',
  onSelectTab,
  reducedMotion = false,
  style,
  testID,
}: NavBarProps): React.JSX.Element {
  const tabs: ReadonlyArray<{ key: NavTabKey; label: string }> = [
    { key: 'home', label: 'HOME' },
    { key: 'arena', label: 'ARENA' },
    { key: 'scouter', label: 'SCOUTER' },
  ];

  return (
    <View testID={testID} accessibilityRole="tablist" style={[styles.bar, style]}>
      {tabs.map((tab) => {
        const isCurrent = activeTab === tab.key;
        const isArenaReady = tab.key === 'arena' && arenaState === 'ready';
        const isArenaLocked = tab.key === 'arena' && arenaState === 'locked';
        const colorKey = tabColor(tab.key, isCurrent, arenaState);
        const a11yLabel =
          tab.key === 'arena' ? arenaAccessibilityLabel(arenaState) : tab.label;

        return (
          <Pressable
            key={tab.key}
            testID={`nav-tab-${tab.key}`}
            onPress={() => onSelectTab(tab.key)}
            accessibilityRole="tab"
            accessibilityLabel={a11yLabel}
            accessibilityState={{ selected: isCurrent, disabled: false }}
            style={[styles.tab, isArenaLocked ? styles.locked : undefined]}
          >
            {isCurrent ? <View style={styles.activeRule} /> : null}
            {isArenaReady ? (
              <View
                testID="nav-arena-ready-dot"
                style={[
                  styles.readyDot,
                  reducedMotion ? styles.readyDotStatic : undefined,
                ]}
              />
            ) : null}
            <Icon
              name={tabIconName(tab.key, arenaState)}
              size={20}
              color={colors[colorKey]}
            />
            <Txt variant="pixel-micro" color={colorKey} uppercase>
              {tab.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 62,
    flexDirection: 'row',
    backgroundColor: colors['slate-glass'],
    borderTopWidth: strokes.hair,
    borderTopColor: colors['scouter-green-dim'],
  },
  tab: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing['space-2'],
    position: 'relative',
  },
  locked: {
    opacity: 0.6,
  },
  activeRule: {
    position: 'absolute',
    top: -1,
    left: '25%',
    right: '25%',
    height: 2,
    backgroundColor: colors['nav-active'],
  },
  readyDot: {
    position: 'absolute',
    top: 8,
    right: '28%',
    width: 6,
    height: 6,
    backgroundColor: colors['kaioken-crimson'],
  },
  readyDotStatic: {
    opacity: 1,
  },
});
