export {
  OBSIDIAN,
  colors,
  spacing,
  radius,
  bevels,
  strokes,
  scanline,
  opacity,
  glows,
  fontFamilies,
  textStyles,
  textStyleByToken,
} from './theme';
export type { FontFamilyKey, ScouterTextToken } from './theme';
export { scouterFontMap, useScouterFonts } from './fonts';
export {
  ChamferBox,
  GLOW_BLEED,
  GLOW_LAYERS,
  chamferPoints,
  resolveChamferAppearance,
} from './ChamferBox';
export type {
  ChamferVariant,
  ChamferAppearance,
  ChamferBoxProps,
} from './ChamferBox';
export { Scanlines, SCANLINE_PATTERN_ID } from './Scanlines';

// Stage 5.1
export { Txt } from './Txt';
export type { TxtProps, TxtVariant, TxtColor } from './Txt';
export { Badge } from './Badge';
export type { BadgeProps, BadgeTone } from './Badge';
export { Button } from './Button';
export type { ButtonProps, ButtonVariant } from './Button';

// Stage 5.2
export { HudCard } from './HudCard';
export type { HudCardProps, HudCardVariant } from './HudCard';
export { Banner } from './Banner';
export type { BannerProps, BannerTone } from './Banner';
export { Plate } from './Plate';
export type { PlateProps } from './Plate';
export { Overlay } from './Overlay';
export type { OverlayProps } from './Overlay';
export { BottomSheet } from './BottomSheet';
export type { BottomSheetProps } from './BottomSheet';
export { Pill } from './Pill';
export type { PillProps } from './Pill';

// Stage 5.3
export { Icon, ICON_NAMES, Mark, LOCK_ON_S_PATH } from './Icon';
export type { IconName, IconProps, MarkProps } from './Icon';
export { AppBar } from './AppBar';
export type { AppBarProps } from './AppBar';
export { NavBar } from './NavBar';
export type { NavBarProps, NavTabKey, ArenaTabState } from './NavBar';

// Stage 5.4
export { XPBar, formatHudNumber, computeFilledSegments } from './XPBar';
export type { XPBarProps, XPBarState } from './XPBar';
export { BossHP } from './BossHP';
export type { BossHPProps } from './BossHP';

// Stage 5.5
export { RepStepper, previewPartialXP } from './RepStepper';
export type { RepStepperProps } from './RepStepper';
export { SetChecklist, formatSetBoxLabel } from './SetChecklist';
export type { SetBoxState, SetBoxItem, SetChecklistProps } from './SetChecklist';

// Stage 5.6
export { Slider, clampValue } from './Slider';
export type { SliderProps } from './Slider';
export { NumberStepper, REPEAT_INTERVAL_MS } from './NumberStepper';
export type { NumberStepperProps } from './NumberStepper';
export { TierRadio } from './TierRadio';
export type { TierOption, TierRadioProps } from './TierRadio';
export { VectorCard } from './VectorCard';
export type { VectorMoveConfig, VectorCardProps } from './VectorCard';

// Stage 5.7
export { ScouterVisor } from './ScouterVisor';
export type { VisorState, VisorVectorNode, ScouterVisorProps } from './ScouterVisor';

// Stage 5.8
export {
  LEVEL_ASSET_PATHS,
  assetsFor,
  sceneBackdrop,
  heroPoseAssets,
  scouterEyepieceAsset,
  calibrationSilhouetteAsset,
} from './assets';
export type { LevelAssets, SceneBackdropName } from './assets';
export { Backdrop, resolveBackdropOpacity } from './Backdrop';
export type { BackdropVariant, BackdropProps } from './Backdrop';
export { HeroStage } from './HeroStage';
export type { HeroStageProps } from './HeroStage';

// Stage 5.9
export { StrikeGrid } from './StrikeGrid';
export type { StrikeGridBundle, StrikeGridProps } from './StrikeGrid';
export { TimeDisplay, formatMMSS } from './TimeDisplay';
export type { TimeDisplayVariant, TimeDisplayProps } from './TimeDisplay';

// Stage 5.10
export { PowerReading } from './PowerReading';
export type { PowerReadingProps } from './PowerReading';
export { LevelRoadmap } from './LevelRoadmap';
export type { RoadmapRowState, RoadmapLevelItem, LevelRoadmapProps } from './LevelRoadmap';
export { BossRadar } from './BossRadar';
export type { BossRadarProps } from './BossRadar';

// Developer gallery
export { ComponentGallery } from './ComponentGallery';
