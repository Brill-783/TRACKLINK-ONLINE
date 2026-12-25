import React, { useRef, useState } from 'react';
import { Box, Button, CircularProgress, Dialog, Grow, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';

const TONES = {
  danger: { color: 'error', Icon: ErrorOutlineRoundedIcon },
  warning: { color: 'warning', Icon: WarningAmberRoundedIcon },
  info: { color: 'primary', Icon: InfoOutlinedIcon },
  success: { color: 'success', Icon: CheckCircleOutlineRoundedIcon },
};

const ConfirmDialog = ({ request, onClose }) => {
  const [busy, setBusy] = useState(false);
  const lastRef = useRef(null);
  if (request) lastRef.current = request;
  const raw = request || lastRef.current || {};
  const isLogout = /logout|log out/i.test(`${raw.title || ''} ${raw.confirmLabel || ''}`) && !raw.secondaryLabel;
  const shown = isLogout
    ? { ...raw, centered: true, title: 'Logout', message: 'Are you sure you want to log out?', confirmLabel: 'Logout', cancelLabel: raw.cancelLabel || 'Cancel' }
    : raw;

  const toneKey = shown.tone || (shown.danger ? 'danger' : 'info');
  const tone = TONES[toneKey] || TONES.info;
  const { Icon } = tone;

  const cancel = () => {
    if (busy) return;
    shown.onCancel?.();
    onClose?.();
  };

  const secondary = async () => {
    if (busy) return;
    setBusy(true);
    try { await shown.onSecondary?.(); } finally { setBusy(false); onClose?.(); }
  };

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await shown.onConfirm?.();
    } finally {
      setBusy(false);
      onClose?.();
    }
  };

  return (
    <Dialog
      open={Boolean(request)}
      onClose={cancel}
      TransitionComponent={Grow}
      transitionDuration={{ enter: 280, exit: 180 }}
      slotProps={{
        transition: { style: { transformOrigin: 'center center' } },
        backdrop: { sx: { backgroundColor: 'rgba(0,0,0,0.45)', transition: 'opacity 280ms ease' } },
        paper: {
          sx: {
            width: shown.centered ? 'min(380px, calc(100vw - 32px))' : 'min(380px, calc(100% - 32px))',
            m: 2,
            borderRadius: shown.centered ? '16px' : '14px',
            backgroundImage: 'none',
            boxShadow: '0 24px 60px rgba(16, 24, 40, 0.28)',
            outline: 'none',
            '&:focus, &:focus-visible': { outline: 'none' },
            '& button:focus, & button:focus-visible': { outline: 'none !important', boxShadow: 'none !important' },
          },
        },
      }}
    >
      <Box sx={{ display: 'flex', gap: 1.5, px: 3, pt: 3, pb: 1.5, ...(shown.centered ? { flexDirection: 'column', alignItems: 'center', textAlign: 'center' } : {}) }}>
        {!shown.centered && (<Box
          sx={(theme) => ({
            width: 36,
            height: 36,
            flexShrink: 0,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: `${tone.color}.main`,
            bgcolor: alpha(theme.palette[tone.color].main, 0.12),
          })}
        >
          <Icon sx={{ fontSize: 20 }} />
        </Box>)}
        <Box sx={{ minWidth: 0, pt: 0.25 }}>
          <Typography sx={{ fontSize: shown.centered ? 20 : 15, fontWeight: 700, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
            {shown.title}
          </Typography>
          {shown.message && (
            <Typography sx={{ fontSize: 13.5, color: 'text.secondary', mt: 0.5, lineHeight: 1.45, overflowWrap: 'anywhere' }}>
              {shown.message}
            </Typography>
          )}
          {shown.detail && (
            <Typography sx={{ fontSize: 13.5, color: 'text.secondary', mt: 1.25, overflowWrap: 'anywhere' }}>{shown.detail}</Typography>
          )}
          {shown.secondaryLabel && (
            <Button size="small" variant="outlined" onClick={secondary} disabled={busy}
              sx={{ mt: 1.25, textTransform: 'none', fontWeight: 600, borderRadius: '999px', px: 2,
                    color: 'var(--tl-btn-accent, #20AAB2)', borderColor: 'color-mix(in srgb, var(--tl-btn-accent, #20AAB2) 45%, #fff)' }}>
              {shown.secondaryLabel}
            </Button>
          )}
        </Box>
      </Box>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1.25,
          px: 2.25,
          pb: 2,
          pt: 0.5,
        }}
      >
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          onClick={cancel}
          disabled={busy}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            flex: shown.centered ? 1 : 'none', minWidth: 96, height: shown.centered ? 44 : 'auto', borderRadius: '10px',
            color: 'var(--tl-btn-accent, #20AAB2)', borderColor: 'color-mix(in srgb, var(--tl-btn-accent, #20AAB2) 45%, #fff)',
          }}
        >
          {shown.cancelLabel || 'Cancel'}
        </Button>
        <Button
          size="small"
          variant="contained"
          disableElevation
          color={tone.color}
          onClick={confirm}
          disabled={busy}
          sx={{
            textTransform: 'none', fontWeight: 600, minWidth: 96, borderRadius: '10px',
            flex: shown.centered ? 1 : 'none', height: shown.centered ? 44 : 'auto',
            backgroundColor: shown.centered ? 'var(--tl-btn-accent, #20AAB2)' : undefined,
            '&:hover': { backgroundColor: shown.centered ? 'color-mix(in srgb, var(--tl-btn-accent, #20AAB2) 85%, #000)' : undefined },
          }}
        >
          {busy ? <CircularProgress size={16} color="inherit" /> : shown.confirmLabel || 'OK'}
        </Button>
      </Box>
    </Dialog>
  );
};

export default ConfirmDialog;