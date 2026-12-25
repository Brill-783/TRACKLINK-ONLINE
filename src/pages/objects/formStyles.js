import { BORDER, TEXT_SECONDARY } from './ObjectsShared';

export const formDialogSx = {
  '& .MuiBackdrop-root': { backgroundColor: 'rgba(148, 163, 184, 0.45)', backdropFilter: 'blur(4px)' },
};

export const formPaperSx = (maxWidth = '860px') => ({
  maxWidth,
  borderRadius: { xs: 0, sm: '16px' },
  m: { xs: 0, sm: 4 },
  width: { xs: '100%', sm: 'calc(100% - 64px)' },
  height: { xs: '100%', sm: 'auto' },
  maxHeight: { xs: '100%', sm: 'calc(100% - 64px)' },
  overflow: 'hidden',
});

export const formTabsSx = (primary) => ({
  flexShrink: 0,
  minHeight: 40,
  bgcolor: '#F8FAFC',
  borderTop: `1px solid ${BORDER}`,
  borderBottom: `1px solid ${BORDER}`,
  '& .MuiTab-root': {
    minHeight: 40,
    minWidth: 0,
    px: '16px',
    textTransform: 'none',
    fontSize: '13.5px', lineHeight: 1.2,
    color: TEXT_SECONDARY,
    borderRight: `1px solid ${BORDER}`,
  },
  '& .MuiTab-root.Mui-selected': { color: primary, fontWeight: 600, bgcolor: '#FFFFFF' },
  '& .MuiTabs-flexContainer': { flexWrap: { xs: 'wrap', sm: 'nowrap' } },
  '& .MuiTab-root': { flex: { xs: '1 1 33.333%', sm: 'none' }, maxWidth: { xs: '33.333%', sm: 'none' } },
  '& .MuiTabs-indicator': { backgroundColor: primary, display: { xs: 'none', sm: 'block' } },
});

export const formActionsSx = {
  flexShrink: 0,
  justifyContent: 'flex-end',
  gap: '10px',
  p: '16px 25px',
  borderTop: `1px solid ${BORDER}`,
  '& > :not(style) ~ :not(style)': { ml: 0 },
};
