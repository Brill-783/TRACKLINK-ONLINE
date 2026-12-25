import React from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  IconButton,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';

const ACCENT = 'var(--tl-btn-accent, var(--tl-accent, #20aab2))';
const BORDER = '#E7EAEE';
const INK = '#202B38';
const MUTED = '#64748B';
const SOFT = '#F5F8FA';

const scrollSx = {
  scrollbarWidth: 'thin',
  scrollbarColor: '#94A3B8 #F1F5F9',
  '&::-webkit-scrollbar': { width: '7px' },
  '&::-webkit-scrollbar-track': { background: '#F1F5F9', borderRadius: '999px' },
  '&::-webkit-scrollbar-thumb': { background: '#94A3B8', borderRadius: '999px' },
  '&::-webkit-scrollbar-thumb:hover': { background: '#64748B' },
};

const FormDialog = ({
  open,
  title,
  subtitle,
  icon,
  onClose,
  onSubmit,
  submitting = false,
  submitLabel = 'Save',
  submitDisabled = false,
  cancelLabel = 'Cancel',
  maxWidth = false,
  tabs,
  tab,
  onTab,
  hideSubmit = false,
  error = '',
  container,
  plain = false,
  extraActions,
  autoHeight = false,
  children,
}) => {
  const theme = useTheme();
  const FONT = 'var(--tl-font-sans, Inter, system-ui, sans-serif)';
  const phone = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <Dialog
      open={Boolean(open)}
      container={container}
      onClose={(_, reason) => reason !== 'backdropClick' && !submitting && onClose?.()}
      disableAutoFocus
      disableEnforceFocus
      disableRestoreFocus
      fullWidth
      maxWidth={maxWidth}
      fullScreen={false}
      slotProps={{
        paper: {
          component: 'form',
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            if (!submitting && !submitDisabled) onSubmit?.();
          },
          style: {
                width: phone ? 'calc(100vw - 24px)' : 776,
                maxWidth: 'calc(100vw - 24px)',
                height: autoHeight ? 'auto' : phone ? 'calc(100dvh - 32px)' : 'calc(100dvh - 64px)',
                maxHeight: phone ? 'calc(100dvh - 32px)' : 'calc(100dvh - 64px)',
                margin: phone ? 12 : 32,
              },
          sx: {
            borderRadius: '18px',
            border: `1px solid ${BORDER}`,
            bgcolor: '#FFFFFF',
            backgroundImage: 'none',
            boxShadow: '0 24px 60px rgba(16, 24, 40, 0.24)',
            fontFamily: FONT,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          },
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          px: { xs: '18px', sm: '22px' },
          pt: phone ? 'max(14px, env(safe-area-inset-top))' : '14px',
          pb: '14px',
          bgcolor: '#FFFFFF',
          flexShrink: 0,
        }}
      >
        {icon && (
          <Box sx={{ display: 'flex', alignItems: 'center', color: ACCENT, flexShrink: 0 }}>
            {icon}
          </Box>
        )}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            component="h2"
            noWrap
            sx={{
              fontSize: { xs: 16.5, sm: 17 },
              fontWeight: 600,
              lineHeight: 1.3,
              color: INK,
              fontFamily: FONT,
            }}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography
              noWrap
              sx={{
                fontSize: 12.5,
                color: MUTED,
                mt: 0.25,
                fontFamily: FONT,
              }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>
        <IconButton
          size="small"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close"
          sx={{
            width: 34,
            height: 34,
            border: `1px solid ${BORDER}`,
            borderRadius: '9px',
            color: INK,
            flexShrink: 0,
          }}
        >
          <CloseIcon sx={{ fontSize: 17 }} />
        </IconButton>
      </Box>

      {/* Tabs */}
      {Array.isArray(tabs) && tabs.length > 0 && (phone ? (
        <Box sx={{ flexShrink: 0, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', bgcolor: SOFT, borderTop: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}` }}>
          {tabs.map((item, idx) => {
            const value = item.key ?? idx;
            const selected = tab === value;
            return (
              <Box key={value} component="button" type="button" disabled={item.disabled} onClick={() => onTab?.(value)}
                sx={{ minHeight: 42, minWidth: 0, px: '4px', border: 0, borderRight: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}`, bgcolor: selected ? '#FFFFFF' : 'transparent', color: selected ? ACCENT : MUTED, fontFamily: FONT, fontSize: 13.5, fontWeight: 600, cursor: 'pointer', boxShadow: selected ? `inset 0 -3px 0 ${ACCENT}` : 'none', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {item.label}
              </Box>
            );
          })}
        </Box>
      ) : (
        <Tabs
          value={tab}
          onChange={(_, value) => onTab?.(value)}
          variant="standard"
          sx={{
            flexShrink: 0,
            minHeight: 50,
            bgcolor: SOFT,
            borderTop: `1px solid ${BORDER}`,
            borderBottom: `1px solid ${BORDER}`,
            '& .MuiTab-root': {
              flex: '1 1 0',
              minHeight: 50,
              textTransform: 'none',
              fontSize: 13.5,
              fontWeight: 600,
              color: MUTED,
              fontFamily: FONT,
              borderRight: `1px solid ${BORDER}`,
              '&:last-of-type': { borderRight: 'none' },
            },
            '& .Mui-selected': { color: `${ACCENT} !important` },
            '& .MuiTabs-indicator': { bgcolor: ACCENT, height: 3 },
          }}
        >
          {tabs.map((item, idx) => (
            <Tab key={item.key ?? idx} value={item.key ?? idx} label={item.label} icon={item.icon} iconPosition="start" disabled={item.disabled} />
          ))}
        </Tabs>
      ))}

      {/* Body */}
      <Box sx={{ flex: autoHeight ? '0 1 auto' : 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column', bgcolor: '#FFFFFF' }}>
        <Box
          sx={{
            ...(autoHeight ? { minHeight: 0 } : { position: 'absolute', inset: 0 }),
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
            overflowX: 'hidden',
            scrollbarGutter: 'stable',
            px: { xs: '14px', sm: '22px' },
            py: { xs: '14px', sm: '20px' },
            ...scrollSx,
          }}
        >
          {children}
        </Box>
      </Box>

      {/* Footer */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: '12px',
          px: { xs: '18px', sm: '22px' },
          pt: '14px',
          pb: phone ? 'max(14px, env(safe-area-inset-bottom))' : '16px',
          borderTop: plain ? 0 : `1px solid ${BORDER}`,
          bgcolor: '#FFFFFF',
          flexShrink: 0,
        }}
      >
        {!!error && (
          <Typography
            sx={{
              flex: 1,
              fontSize: 12.5,
              fontWeight: 600,
              color: '#DC2626',
              lineHeight: 1.4,
              fontFamily: FONT,
            }}
          >
            {error}
          </Typography>
        )}
        <Button
          type="button"
          onClick={onClose}
          disabled={submitting}
          sx={{
            textTransform: 'none',
            fontFamily: FONT,
            color: ACCENT,
            border: '1px solid color-mix(in srgb, var(--tl-btn-accent, var(--tl-accent, #20aab2)) 35%, #FFFFFF)',
            borderRadius: '10px',
            px: '24px',
            height: 40,
            fontWeight: 600,
          }}
        >
          {cancelLabel}
        </Button>
        {extraActions}
        {!hideSubmit && (
          <Button
            type="submit"
            disabled={submitting || submitDisabled}
            sx={{
              textTransform: 'none',
              fontFamily: FONT,
              color: '#FFFFFF',
              borderRadius: '10px',
              px: '30px',
              height: 40,
              fontWeight: 600,
              bgcolor: ACCENT,
              boxShadow: 'none',
              '&:hover': { bgcolor: ACCENT, filter: 'brightness(0.94)', boxShadow: 'none' },
              '&.Mui-disabled': { color: '#FFFFFF', opacity: 0.55 },
            }}
          >
            {submitting ? <CircularProgress size={18} color="inherit" /> : submitLabel}
          </Button>
        )}
      </Box>
    </Dialog>
  );
};

export default FormDialog;