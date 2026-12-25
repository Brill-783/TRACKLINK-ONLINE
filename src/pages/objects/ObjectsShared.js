export const BORDER = '#DCE4EC';
export const BORDER_SUBTLE = '#E6ECF2';
export const FONT_FAMILY = 'var(--tl-font-sans, Inter, Arial, sans-serif)';
export const SURFACE = '#FFFFFF';
export const SURFACE_SOFT = '#F9FBFD';
export const SURFACE_MUTED = '#F4F7FA';
export const SELECTED_BG = '#EFFBFC';
export const TEXT = '#1E293B';
export const TEXT_STRONG = '#0F172A';
export const TEXT_SECONDARY = '#64748B';
export const PRIMARY = '#00B8C4';
export const PRIMARY_DARK = '#009BA6';
export const PRIMARY_SOFT = '#E8FAFB';
export const PRIMARY_RING = 'rgba(0, 184, 196, 0.32)';

export const deviceLabelSx = { fontSize: '14px', fontWeight: 600, color: TEXT };

export const getDeviceCheckboxSx = (primary = PRIMARY) => ({
  p: 0,
  color: BORDER,
  '&.Mui-checked': { color: primary },
});

export const scrollableSx = {
  scrollbarWidth: 'thin',
  '&::-webkit-scrollbar': { width: 5 },
  '&::-webkit-scrollbar-thumb': { backgroundColor: '#CBD5E1', borderRadius: 6 },
};

export const normalizePhoneDigits = (value) => String(value || '').replace(/\D/g, '');

export const formatFriendlyError = (raw, fallback = 'Something went wrong. Please try again.') => {
  const text = String(raw || '').trim();
  if (!text || text.length > 200 || text.startsWith('<') || text.includes('Exception')) {
    return fallback;
  }
  return text;
};

export const showAlertModal = (_type, title, message) => {
  window.alert(`${title}\n\n${message}`);
};

export const COMMAND_TYPES = [
  { key: 'custom', label: 'Custom command' },
  { key: 'engineStop', label: 'Engine stop' },
  { key: 'engineResume', label: 'Engine resume' },
];

export const ENGINE_COMMAND_PRESETS = [];

export const formatCommandError = (raw) =>
  formatFriendlyError(raw, 'Could not send the command. Please try again.');

export const getFieldSx = (primary = PRIMARY) => ({
  '& .MuiOutlinedInput-root': {
    borderRadius: '10px',
    '&.Mui-focused fieldset': { borderColor: primary },
  },
});

export const getSelectSx = (primary = PRIMARY) => ({
  borderRadius: '10px',
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: primary },
});

export const modalDialogSx = { '& .MuiDialog-paper': { borderRadius: '12px' } };