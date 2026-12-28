import type { SessionResult, UserStats } from './types';

const REQUIRED_LIMIT_BREAKS = 2;

export function recordSession(stats: UserStats, sessionResult: SessionResult): UserStats {
  if (sessionResult.dayMode !== 'main') {
    return stats;
  }

  const pushQualifies =
    sessionResult.primaryLimitBreaks.push1 && !sessionResult.primaryHadPartial.push1;
  const pullQualifies =
    sessionResult.primaryLimitBreaks.pull && !sessionResult.primaryHadPartial.pull;
  const legsQualifies =
    sessionResult.primaryLimitBreaks.legs && !sessionResult.primaryHadPartial.legs;

  const qualified = pushQualifies && pullQualifies && legsQualifies;
  const nextCounter = qualified
    ? Math.min(REQUIRED_LIMIT_BREAKS, stats.consecutive_limit_breaks + 1)
    : 0;

  return {
    ...stats,
    consecutive_limit_breaks: nextCounter,
  };
}

export function bossUnlocked(stats: UserStats): boolean {
  return (
    stats.bossXP >= stats.dailyCap &&
    stats.consecutive_limit_breaks >= REQUIRED_LIMIT_BREAKS
  );
}
