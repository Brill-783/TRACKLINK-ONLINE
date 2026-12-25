import React from 'react';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, Tab, Tabs, Typography, useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';

const FormDialog = ({
  open,
  title,
  subtitle,
  onClose,
  onSubmit,
  submitting = false,
  submitLabel = 'Save',
  submitDisabled = false,
  maxWidth = 'sm',
  tabs,
  tab,
  onTab,
  hideSubmit = false,
  children,
}) => {
  const theme = useTheme();
  const FONT = 'var(--tl-font-sans, Inter, system-ui, sans-serif)';
  const phone = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <Dialog
      open={Boolean(open)}
      onClose={(_, reason) => reason !== 'backdropClick' && !submitting && onClose?.()}
      disableAutoFocus
      disableEnforceFocus
      disableRestoreFocus
      fullWidth
      maxWidth={maxWidth}
      fullScreen={phone}
      slotProps={{
        paper: {
          component: 'form',
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            if (!submitting && !submitDisabled) onSubmit?.();
          },
          sx: {
            borderRadius: phone ? 0 : '16px',
            border: phone ? 0 : '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            maxHeight: phone ? '100dvh' : 'calc(100% - 40px)',
            backgroundImage: 'none',
            boxShadow: '0 24px 60px rgba(16, 24, 40, 0.24)', fontFamily: FONT,
          },
        },
      }}
    >
      <DialogTitle
        component="div"
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.25,
          px: { xs: 2, sm: 2.5 },
          pt: 'max(14px, env(safe-area-inset-top))',
          pb: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography component="h2" noWrap sx={{ fontSize: { xs: 15.5, sm: 16.5 }, fontWeight: 700, lineHeight: 1.3, fontFamily: FONT }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography noWrap sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.25, fontFamily: FONT }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        <IconButton
          size="small"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close"
          edge="end"
          sx={{
            border: 1,
            borderColor: 'divider',
            borderRadius: '8px',
            width: 32,
            height: 32,
            flexShrink: 0,
          }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      {tabs && (
        <Tabs
          value={tab}
          onChange={(_, value) => onTab?.(value)}
          variant="fullWidth"
          sx={{
            minHeight: 40,
            borderBottom: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            '& .MuiTab-root': { minHeight: 40, textTransform: 'none', fontSize: 13.5, fontWeight: 600 },
          }}
        >
          {tabs.map((item) => (
            <Tab key={item.key} value={item.key} label={item.label} icon={item.icon} iconPosition="start" disabled={item.disabled} />
          ))}
        </Tabs>
      )}

      <DialogContent
        sx={{
          px: { xs: 2, sm: 2.5 },
          pt: { xs: '16px !important', sm: '18px !important' },
          pb: { xs: 2, sm: 2.5 },
          bgcolor: phone ? '#f8fafc' : 'background.paper',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {children}
      </DialogContent>

      <DialogActions
        sx={{
          px: { xs: 2, sm: 2.5 },
          pt: 1.25,
          pb: 'max(12px, env(safe-area-inset-bottom))',
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          gap: 1,
        }}
      >
        <Button
          variant="outlined"
          color="inherit"
          onClick={onClose}
          disabled={submitting}
          sx={{
            textTransform: 'none',
            minWidth: { xs: 0, sm: 88 },
            flex: { xs: 1, sm: '0 0 auto' },
            height: 38,
            borderRadius: '10px',
            borderColor: 'divider',
            fontWeight: 600,
          }}
        >
          Cancel
        </Button>
        {!hideSubmit && (
          <Button
            type="submit"
            variant="contained"
            disableElevation
            disabled={submitting || submitDisabled}
            sx={{
              textTransform: 'none',
              fontFamily: FONT,
              minWidth: { xs: 0, sm: 96 },
              flex: { xs: 1, sm: '0 0 auto' },
              height: 38,
              borderRadius: '10px',
              fontWeight: 600,
            }}
          >
            {submitting ? <CircularProgress size={18} color="inherit" /> : submitLabel}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default FormDialog;
