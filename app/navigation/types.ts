export type FirstRunStackParamList = {
  Consent: undefined;
  Calibration: { mode?: 'initial' | 'recalibrate' } | undefined;
};

export type ArenaStackParamList = {
  ArenaMain: undefined;
  Victory:
    | {
        level?: number;
        wasLv16Clear?: boolean;
        lv16Clears?: number;
      }
    | undefined;
};

export type ScouterStackParamList = {
  ScouterMain: undefined;
  Settings: undefined;
  Calibration: { mode?: 'initial' | 'recalibrate' } | undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Arena: undefined;
  Scouter: undefined;
};
