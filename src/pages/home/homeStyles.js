import { BRAND } from '../../brand/brand';

export const PRIMARY = BRAND.primary || '#20AAB2';
export const PRIMARY_DARK = BRAND.primaryDark || '#178E97';
export const SURFACE = '#FFFFFF';
export const SURFACE_SOFT = '#F5F8FA';
export const FLOAT_BG = '#FFFFFF';
export const FLOAT_SHADOW = '0 10px 30px rgba(15, 23, 42, 0.10), 0 2px 6px rgba(15, 23, 42, 0.06)';
export const BORDER = BRAND.border || '#E2E8F0';
export const TEXT = BRAND.ink || '#1E293B';
export const TEXT_STRONG = '#1E293B';
export const TEXT_SECONDARY = BRAND.textSecondary || '#64748B';
export const TEXT_MUTED = BRAND.textMuted || '#94A3B8';

export const FONT = 'var(--tl-font-sans, Inter, Arial, sans-serif)';
export const FONT_WEIGHT = { regular: 400, medium: 500, semibold: 600, bold: 700 };
export const TYPE = { caption: 12, body: 13, title: 15 };

export const PAGE_PX = { xs: 1.25, sm: 1.5 };
export const GAP = { xs: 1.25, sm: 1.5 };
export const CARD_RADIUS = '16px';
export const CONTROL_H = 38;
export const HEAD_H = 44;
export const ROW_H = 50;
export const ADDRESS_CHANGE_SPIN_MS = 600;

export const COLUMNS = [
  { id: 'unit', label: 'Unit', minWidth: 190 },
  { id: 'connection', label: 'Connection', minWidth: 105 },
  { id: 'status', label: 'Status', minWidth: 105 },
  { id: 'speed', label: 'Speed', minWidth: 85 },
  { id: 'today', label: 'Distance Covered Today', minWidth: 155 },
  { id: 'yesterday', label: 'Distance Covered Yesterday', minWidth: 175 },
  { id: 'location', label: 'Current Location', minWidth: 260 },
];

export const STATUS_COLORS = {
  moving: { main: '#16A34A', text: '#15803D', bg: '#E9F9EF', border: '#BBE7C9' },
  parked: { main: '#2563EB', text: '#1D4ED8', bg: '#EAF1FE', border: '#C3D4FB' },
  idle: { main: '#2563EB', text: '#1D4ED8', bg: '#EAF1FE', border: '#C3D4FB' },
  offline: { main: '#DC2626', text: '#B91C1C', bg: '#FDECEC', border: '#F5C6C6' },
  expired: { main: '#EAB308', text: '#92400E', bg: '#FFFBEB', border: '#FDE68A' },
  stopped: { main: '#2563EB', text: '#1D4ED8', bg: '#EAF1FE', border: '#C3D4FB' },
};

export const OFFLINE_AFTER_MS = 5 * 60 * 1000;
export const DISTANCE_STORAGE_KEY = 'tracklink-home-distances';

export const scrollableSx = {
  scrollbarWidth: 'thin',
  scrollbarColor: `${BORDER} transparent`,
  '&::-webkit-scrollbar': { width: '5px', height: '5px' },
  '&::-webkit-scrollbar-track': { backgroundColor: 'transparent' },
  '&::-webkit-scrollbar-thumb': { backgroundColor: '#CBD5E1', borderRadius: '99px' },
};