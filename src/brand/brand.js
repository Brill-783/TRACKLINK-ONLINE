export const BRAND = {
  name: 'TrackLink',
  companyName: 'TrackLink Secure Limited',
  domain: 'tracklink.online',

  primary: '#20AAB2',
  primaryDark: '#178E97',
  primaryDisabled: 'rgba(32, 170, 178, 0.42)',

  secondary: '#344054',
  shell: '#F7F9FC',

  sidebar: '#FFFFFF',
  header: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceSoft: '#F5F8FA',

  buttonBg: '#20AAB2',
  buttonHover: '#178E97',
  buttonSoft: 'rgba(32, 170, 178, 0.10)',
  buttonText: '#FFFFFF',

  navSurface: '#FFFFFF',
  navActiveGradient: 'linear-gradient(90deg, #E6F7F7 0%, #F1FAFA 100%)',
  navActiveBg: '#E6F7F7',
  navActiveText: '#147D85',
  navText: '#475467',
  navIcon: '#667085',
  navMuted: '#98A2B3',

  logoText: '#263238',

  splash: {
    bg: '#FFFFFF',
    tint: 'rgba(32, 170, 178, 0.24)',
    spinner: '#20AAB2',
    spinnerTrack: 'rgba(32, 170, 178, 0.18)',
    skeleton: '#F1F4F5',
    skeletonShine: '#F8FAFA',
    skeletonTeal: 'rgba(32, 170, 178, 0.13)',
    skeletonTealShine: 'rgba(32, 170, 178, 0.22)',
    railTint: 'rgba(32, 170, 178, 0.12)',
    minMs: 1600,
    wordPaleDark: '#D9DEE1',
    wordPaleTeal: 'rgba(32, 170, 178, 0.26)',
    sidebarWide: 'clamp(220px, 15vw, 290px)',
    sidebarRail: 'clamp(52px, 4.6vw, 64px)',
    sidebarPhone: 'clamp(44px, 12vw, 52px)',
    headerHeight: 'clamp(46px, 7.2vh, 56px)',
    panelWidth: { sm: 285, md: 315, lg: 335 },
  },

  ink: '#202B38',
  slateMuted: '#667085',
  textSecondary: '#667085',
  textMuted: '#98A2B3',

  border: '#E1E7ED',
  borderLight: '#EDF1F5',

  status: {
    moving: {
      main: '#16834A',
      text: '#146C3C',
      bg: '#E8F6EE',
    },

    parked: {
      main: '#2872C8',
      text: '#205A9E',
      bg: '#EAF2FC',
    },

    idling: {
      main: '#2872C8',
      text: '#205A9E',
      bg: '#EAF2FC',
    },

    offline: {
      main: '#D04444',
      text: '#A52F2F',
      bg: '#FDECEC',
    },

    notConnected: {
      main: '#D04444',
      text: '#A52F2F',
      bg: '#FDECEC',
    },

    expired: {
      main: '#D99A18',
      text: '#95630A',
      bg: '#FFF5D9',
    },
  },
};

export const GREY = {
  50: '#F8FAFC',
  100: '#F1F4F7',
  200: '#E8EDF2',
  300: '#DDE3EA',
  400: '#C5CED8',
  500: '#98A2B3',
  600: '#667085',
  700: '#475467',
  800: '#344054',
  900: '#202B38',
};

export const FONT_FAMILY =
  'var(--tl-font-sans, Inter, Arial, sans-serif)';

export const FONT_WEIGHT = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 600,
};

export const FONT_LINE_HEIGHT = {
  title: 'var(--tl-lh-title, 1.25)',
  compact: 1.35,
  body: 1.45,
  relaxed: 1.5,
};

export const FONT_LETTER_SPACING = {
  normal: 'normal',
  nav: '-0.01em',
  status: '0.025em',
};

export const FONT_SIZE = {
  caption: 'var(--tl-fs-meta)',
  small: 'var(--tl-fs-value)',
  body: 'var(--tl-fs-value)',
  input: 'var(--tl-fs-input)',
  formLabel: 'var(--tl-fs-form-label)',
  button: 'var(--tl-fs-menu)',
  title: 'var(--tl-fs-group)',
  dialogTitle: 'var(--tl-fs-dialog-title)',
  alert: 'var(--tl-fs-alert)',
  pagination: 'var(--tl-fs-pagination)',
  h3: 'var(--tl-fs-card-title)',
  h2: 'var(--tl-fs-card-title)',
  h1: 'var(--tl-fs-panel-title)',
};

export const sanitizeSystem = (systemInfo) => {
  if (!systemInfo) return systemInfo;

  const attributes = { ...(systemInfo.attributes || {}) };

  [
    'sidebarColor',
    'sidebarBg',
    'colorSidebar',
    'headerColor',
    'headerBg',
    'colorHeader',
    'colorSecondary',
  ].forEach((key) => {
    delete attributes[key];
  });

  attributes.colorPrimary = BRAND.primary;
  attributes.color = BRAND.primary;
  attributes.primaryColor = BRAND.primary;
  attributes.buttonColor = BRAND.primary;

  return {
    ...systemInfo,
    attributes,
  };
};

export default {
  BRAND,
  GREY,
  FONT_FAMILY,
  FONT_WEIGHT,
  FONT_LINE_HEIGHT,
  FONT_LETTER_SPACING,
  FONT_SIZE,
  sanitizeSystem,
};

// Back-compat alias - old code imported sanitizeServer
export const sanitizeServer = sanitizeSystem;