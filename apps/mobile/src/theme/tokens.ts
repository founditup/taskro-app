export const palette = {
  ink: '#10231D',
  forest: '#123F32',
  emerald: '#1E7358',
  mint: '#DDF4EA',
  canvas: '#F5F7F4',
  surface: '#FFFFFF',
  line: '#DCE4DF',
  muted: '#64736D',
  warning: '#A85F00',
  warningSoft: '#FFF1D6',
  danger: '#B42318',
  dangerSoft: '#FEE4E2',
  info: '#175CD3',
  infoSoft: '#E8F1FF',
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
} as const;

export const lightColors = {
  background: palette.canvas,
  surface: palette.surface,
  surfaceRaised: palette.surface,
  text: palette.ink,
  textMuted: palette.muted,
  primary: palette.forest,
  primaryPressed: palette.ink,
  onPrimary: palette.white,
  accent: palette.emerald,
  accentSoft: palette.mint,
  border: palette.line,
  danger: palette.danger,
  dangerSoft: palette.dangerSoft,
  warning: palette.warning,
  warningSoft: palette.warningSoft,
  info: palette.info,
  infoSoft: palette.infoSoft,
  overlay: 'rgba(16, 35, 29, 0.48)',
  transparent: palette.transparent,
} as const;

export const darkColors: ColorTokens = {
  ...lightColors,
  background: '#09130F',
  surface: '#11211B',
  surfaceRaised: '#183027',
  text: '#F1F7F4',
  textMuted: '#A8B8B1',
  primary: '#7DD7B4',
  primaryPressed: '#A8E7CE',
  onPrimary: '#0B2B21',
  accent: '#64C6A1',
  accentSoft: '#173A2E',
  border: '#29463B',
};

export type ColorTokens = { [Key in keyof typeof lightColors]: string };

export const spacing = { none: 0, xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const radii = { none: 0, sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;
export const typography = {
  display: { fontSize: 36, lineHeight: 42, fontWeight: '700' as const, letterSpacing: -1.1 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.6 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' as const },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' as const },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
} as const;
export const shadows = {
  card: { shadowColor: palette.black, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 3 },
} as const;
export const hitSlop = 8;
export const minTouchTarget = 44;
