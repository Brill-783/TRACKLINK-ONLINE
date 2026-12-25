export const COLORS = {
  text: 'var(--theme-text, var(--tl-text-primary, #30313D))',
  textSecondary: 'var(--theme-neutral-700, #6B7485)',
  textMuted: 'var(--theme-neutral-500, #AAB3C0)',
  border: 'var(--theme-border, var(--tl-border, #DDE3E8))',
  surface: 'var(--theme-base, #ffffff)',
  surfaceMuted: '#F3F5F8',
  errorText: '#B42318',
  errorBg: '#FFF8F8',
  errorBorder: '#F1C7C7',
};

export const FONT =
  'var(--tl-font-sans, Inter, system-ui, -apple-system, "Segoe UI", sans-serif)';

export const fontStyle = { fontFamily: `${FONT} !important` };

export const scrollableSx = {
  scrollbarWidth: 'thin',
  scrollbarColor: 'var(--theme-neutral-400, #CBD5E1) transparent',
  '&::-webkit-scrollbar': { width: '7px', height: '7px' },
  '&::-webkit-scrollbar-track': { backgroundColor: 'transparent' },
  '&::-webkit-scrollbar-thumb': {
    backgroundColor: 'var(--theme-neutral-400, #CBD5E1)',
    borderRadius: '8px',
    border: '2px solid transparent',
    backgroundClip: 'padding-box',
  },
};

export const STATUS_STYLES = {
  Active: {
    backgroundColor: '#0E9F52',
    color: '#FFFFFF',
    border: '1px solid #0B8443',
  },
  Inactive: {
    backgroundColor: '#C62828',
    color: '#FFFFFF',
    border: '1px solid #A31D1D',
  },
};