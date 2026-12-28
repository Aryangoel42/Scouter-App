export type DayKey = string;

export type Weekday = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export type SagaTier = 1 | 2 | 3 | 4;

export type LevelNumber =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16;

export type DayMode = 'main' | 'rope' | 'ladder' | 'rest' | 'run';

export type FatigueState = 'none' | 'bean_offered' | 'fatigued' | 'cleared';

export type SetSource = 'home' | 'arena' | 'makeup';

export type ExerciseColumn =
  | 'push1'
  | 'push2'
  | 'pull'
  | 'legs'
  | 'core'
  | 'rope'
  | 'warmup'
  | 'ladder';

export type SetColumn = ExerciseColumn | 'run' | 'mobility' | 'cardio';

export type StrikeMove = 'push' | 'dip' | 'pull' | 'rope';

export type StrikeLabel = 'PUSH' | 'DIP' | 'PULL' | 'ROPE';

export type ReducedMotionSetting = 'auto' | 'on' | 'off';

export type VectorKey = 'push' | 'pull' | 'legs' | 'core';

export interface VectorLevels {
  readonly push: number;
  readonly pull: number;
  readonly legs: number;
  readonly core: number;
}

export interface Tier1Substitute {
  readonly name: string;
  readonly reps: number;
}

export interface Exercise {
  readonly id: string;
  readonly name: string;
  readonly source: string;
  readonly column: ExerciseColumn;
  readonly sets: number;
  readonly reps?: number;
  readonly seconds?: number;
  readonly perSide: boolean;
  readonly primary: boolean;
  readonly unitLabel?: string;
  readonly lastSetReps?: number;
  readonly tier1Substitute?: Tier1Substitute;
}

export interface StrikeBundle {
  readonly label: StrikeLabel;
  readonly move: StrikeMove;
  readonly name: string;
  readonly reps: number;
  readonly dmgPerRep: number;
  readonly damage: number;
}

export interface FormName {
  readonly short: string;
  readonly full: string;
}

export interface BossConfig {
  readonly name: string;
  readonly maxHP: number;
  readonly regenPerMin: number;
}

export interface TuesdayConfig {
  readonly rope: readonly Exercise[];
  readonly halfVolume: readonly string[];
}

export interface SundaySprints {
  readonly name: string;
  readonly sets: number;
}

export interface SundayConfig {
  readonly runKm: number;
  readonly style: string;
  readonly sourceLabel: string;
  readonly timeCapMin: number | null;
  readonly sprints: SundaySprints | null;
  readonly sprintsMode: 'addOn' | 'alternate' | null;
  readonly default: 'run' | 'sprints';
}

export interface Level {
  readonly level: LevelNumber;
  readonly tier: SagaTier;
  readonly form: FormName;
  readonly boss: BossConfig;
  readonly backdrop: string;
  readonly xpCap: number;
  readonly graduationBenchmark: string;
  readonly main: readonly Exercise[];
  readonly tuesday: TuesdayConfig;
  readonly sunday: SundayConfig;
}

export interface WeeklySchedule {
  readonly restDayDefault: Weekday;
  readonly warmupBonusXP: number;
  readonly mobilityXP: number;
  readonly ladderPbBonusXP: number;
  readonly warmup: readonly Exercise[];
  readonly thursdayLadder: readonly Exercise[];
}

export interface LevelsFile {
  readonly version: 1;
  readonly weekly: WeeklySchedule;
  readonly strikeBundles: Record<'1' | '2' | '3' | '4', readonly StrikeBundle[]>;
  readonly levels: readonly Level[];
}

export interface CalibrationRange {
  readonly min: number;
  readonly max: number;
}

export interface CalibrationMoveA {
  readonly name: string;
  readonly cap: number;
}

export interface CalibrationMoveB {
  readonly name: string;
  readonly cap: number;
  readonly range: CalibrationRange;
}

export interface CalibrationTwoMove {
  readonly moveA: CalibrationMoveA;
  readonly moveB: CalibrationMoveB;
}

export interface CalibrationTierConfig {
  readonly tier: SagaTier;
  readonly name: string;
  readonly twoMove: CalibrationTwoMove | null;
}

export interface CalibrationVectorConfig {
  readonly label: string;
  readonly unit: 'reps' | 'seconds';
  readonly range: CalibrationRange;
  readonly cap: number;
  readonly tiers: readonly CalibrationTierConfig[];
}

export interface CalibrationVectorInput {
  readonly tier: SagaTier;
  readonly value: number;
  readonly secondValue?: number;
}

export interface CalibrationConfig {
  readonly version: 1;
  readonly formula: {
    readonly vectorLevel: string;
    readonly twoMove: string;
    readonly startingLevel: string;
    readonly power: string;
  };
  readonly defaults: Record<VectorKey, CalibrationVectorInput>;
  readonly vectors: Record<VectorKey, CalibrationVectorConfig>;
}

export interface PendingRestDay {
  readonly day: Weekday;
  readonly effectiveFromDayKey: DayKey;
}

export interface ThursdayLadderPBs {
  readonly '1': number | null;
  readonly '2': number | null;
  readonly '3': number | null;
  readonly '4': number | null;
}

export interface LifetimeStats {
  readonly push: number;
  readonly pull: number;
  readonly squat: number;
  readonly rope: number;
}

export interface UserSettings {
  readonly soundEnabled: boolean;
  readonly hapticsEnabled: boolean;
  readonly reducedMotion: ReducedMotionSetting;
  readonly combatAssist: boolean;
  readonly reminderEnabled: boolean;
  readonly reminderTime: string | null;
}

export interface UserStats {
  readonly schemaVersion: 1;
  readonly powerLevel: number;
  readonly vectorLevels: VectorLevels;
  readonly calibratedStartingLevel: number;
  readonly clearedLevels: readonly number[];
  readonly bossXP: number;
  readonly dailyCap: number;
  readonly lifetimeXP: number;
  readonly bossEpochStartedAt: string;
  readonly bossEpochBaseXP: number;
  readonly limitBreakEpochStartedAt: string;
  readonly streak: number;
  readonly lastLoggedDate: DayKey | null;
  readonly fatigueState: FatigueState;
  readonly fatigueXpDrained: number;
  readonly missedDayKeys: readonly DayKey[];
  readonly excusedDayKeys: readonly DayKey[];
  readonly restDays: readonly Weekday[];
  readonly pendingRestDay: PendingRestDay | null;
  readonly senzuBeans: number;
  readonly lastBeanStreakMilestone: number;
  readonly zenkai_damage_buff_percent: number;
  readonly consecutive_limit_breaks: number;
  readonly bossesDefeated: number;
  readonly lv16Clears: number;
  readonly bossHP: number;
  readonly bossRegen: number;
  readonly thursday_ladder_pb_seconds: ThursdayLadderPBs;
  readonly lifetime_stats: LifetimeStats;
  readonly lastRecalibratedAt: string | null;
  readonly consentAcceptedAt: string;
  readonly analyticsOptIn: boolean;
  readonly settings: UserSettings;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SetLog {
  readonly id: string;
  readonly dayKey: DayKey;
  readonly exerciseId: string;
  readonly column: SetColumn;
  readonly setIndex: number | null;
  readonly reps: number | null;
  readonly seconds: number | null;
  readonly targetReps: number | null;
  readonly targetSeconds: number | null;
  readonly isPartial: boolean;
  readonly isLimitBreak: boolean;
  readonly xpAwarded: number;
  readonly source: SetSource;
  readonly distanceKm: number | null;
  readonly durationMinutes: number | null;
  readonly ladderElapsedSeconds: number | null;
  readonly makeupForDayKey: DayKey | null;
  readonly fightId: string | null;
  readonly damageDealt: number | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deleted: boolean;
}

export type CombatStatus =
  | 'ready'
  | 'engaged'
  | 'paused'
  | 'retreatConfirm'
  | 'timedOut'
  | 'won';

export interface LastStrikeUndo {
  readonly button: StrikeMove;
  readonly damage: number;
  readonly reps: number;
  readonly timestampMs: number;
  readonly expiresAtMs: number;
}

export interface CombatState {
  readonly status: CombatStatus;
  readonly level: number;
  readonly maxHP: number;
  readonly currentHP: number;
  readonly regenPerMin: number;
  readonly assistEnabled: boolean;
  readonly zenkaiPercent: number;
  readonly strikesLogged: number;
  readonly lastStrikeAtMs: number | null;
  readonly lockoutUntilMs: number | null;
  readonly lastTickAtMs: number | null;
  readonly pausedAtMs: number | null;
  readonly regenElapsedMs: number;
  readonly idleElapsedMs: number;
  readonly undoableStrike: LastStrikeUndo | null;
  readonly zenkaiEarned: boolean;
  readonly retreated: boolean;
}

export type CombatEvent =
  | { readonly type: 'engage'; readonly nowMs: number }
  | { readonly type: 'strike'; readonly button: StrikeMove; readonly nowMs: number }
  | { readonly type: 'undo'; readonly nowMs: number }
  | { readonly type: 'tick'; readonly nowMs: number }
  | { readonly type: 'background'; readonly nowMs: number }
  | { readonly type: 'resume'; readonly nowMs: number }
  | { readonly type: 'retreat'; readonly nowMs: number }
  | { readonly type: 'stay'; readonly nowMs: number }
  | { readonly type: 'leave'; readonly nowMs: number };

export interface SessionResult {
  readonly dayKey: DayKey;
  readonly dayMode: DayMode;
  readonly primaryLimitBreaks: {
    readonly push1: boolean;
    readonly pull: boolean;
    readonly legs: boolean;
  };
  readonly primaryHadPartial: {
    readonly push1: boolean;
    readonly pull: boolean;
    readonly legs: boolean;
  };
}

export interface WorkoutExercise extends Exercise {
  readonly optional: boolean;
}

export interface WorkoutPlan {
  readonly dayKey: DayKey;
  readonly weekday: Weekday;
  readonly effectiveWeekday: Weekday;
  readonly level: LevelNumber;
  readonly tier: SagaTier;
  readonly mode: DayMode;
  readonly warmup: readonly WorkoutExercise[];
  readonly exercises: readonly WorkoutExercise[];
  readonly ropeOptions: readonly WorkoutExercise[];
  readonly sunday: SundayConfig | null;
}
