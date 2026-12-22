export type ReadingTheme = 'dark' | 'light' | 'sepia';

export interface ReadingPreferences {
  readonly version: 1;
  readonly fontSizePx: number;
  readonly theme: ReadingTheme;
}

export const READING_FONT_SIZE_MIN = 14;
export const READING_FONT_SIZE_MAX = 26;
export const READING_FONT_SIZE_STEP = 2;
export const DEFAULT_FONT_SIZE_PX = 18;
export const DEFAULT_THEME: ReadingTheme = 'dark';

export const DEFAULT_PREFERENCES: ReadingPreferences = {
  version: 1,
  fontSizePx: DEFAULT_FONT_SIZE_PX,
  theme: DEFAULT_THEME,
};

export const READING_THEMES: readonly ReadingTheme[] = ['dark', 'light', 'sepia'];

export const THEME_LABELS: Record<ReadingTheme, string> = {
  dark: 'Noturno',
  light: 'Claro',
  sepia: 'Sépia',
};

export const THEME_COLOR_META: Record<ReadingTheme, string> = {
  dark: '#141619',
  light: '#F8FAFC',
  sepia: '#F4ECD8',
};

export const THEME_CSS_TOKENS: Record<ReadingTheme, Readonly<Record<string, string>>> = {
  dark: {
    '--reading-bg': '#141619',
    '--reading-fg': '#ECEAE4',
    '--surface-raised': '#1D2026',
    '--surface-subtle': '#252931',
    '--ink-secondary': '#A1A7B3',
    '--ink-disabled': '#64748B',
    '--accent': '#60A5FA',
    '--accent-ink': '#0F172A',
    '--accent-soft': '#1E3A5F',
    '--verse-num': '#60A5FA',
    '--border-hairline': '#2D323D',
    '--status-warning': '#D97706',
    '--status-error': '#F87171',
  },
  light: {
    '--reading-bg': '#F8FAFC',
    '--reading-fg': '#0F172A',
    '--surface-raised': '#FFFFFF',
    '--surface-subtle': '#EEF2F7',
    '--ink-secondary': '#475569',
    '--ink-disabled': '#94A3B8',
    '--accent': '#1D4ED8',
    '--accent-ink': '#FFFFFF',
    '--accent-soft': '#DBEAFE',
    '--verse-num': '#2563EB',
    '--border-hairline': '#E2E8F0',
    '--status-warning': '#B45309',
    '--status-error': '#B91C1C',
  },
  sepia: {
    '--reading-bg': '#F4ECD8',
    '--reading-fg': '#3B2F23',
    '--surface-raised': '#FAF4E6',
    '--surface-subtle': '#EAE0C8',
    '--ink-secondary': '#6E5D4B',
    '--ink-disabled': '#94A3B8',
    '--accent': '#1D4ED8',
    '--accent-ink': '#FFFFFF',
    '--accent-soft': '#DBEAFE',
    '--verse-num': '#2563EB',
    '--border-hairline': '#DFD2B6',
    '--status-warning': '#B45309',
    '--status-error': '#B91C1C',
  },
};
