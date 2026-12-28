import { colors as buyerColors, font as buyerFont, radius as buyerRadius } from '../customer/theme';

export const heroColors = {
  ink: buyerColors.ink, muted: buyerColors.muted, faint: '#99A69D', canvas: '#FFFFFF', surface: '#FFFFFF',
  line: buyerColors.line, primary: buyerColors.green, primarySoft: buyerColors.mint, lime: buyerColors.lime, amber: '#F79009',
  amberSoft: '#FFF4E5', danger: '#D92D20', dangerSoft: '#FEF3F2', blue: '#1677B8', blueSoft: '#EFF7FC',
} as const;

export const heroSpace = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const heroRadius = buyerRadius;
export const heroFont = buyerFont;
