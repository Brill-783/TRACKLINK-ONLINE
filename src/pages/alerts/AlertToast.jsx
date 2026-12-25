import React, { useEffect, useRef } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import NotificationsIcon from '@mui/icons-material/Notifications';

let sharedCtx = null;
const getAudio = () => {
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return sharedCtx;
};
const unlockAudio = () => {
  try {
    const ctx = getAudio();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (_) {}
};
const playSound = (sound) => {
  if (!sound) return;
  try {
    const ctx = getAudio();
    if (ctx.state === 'suspended') ctx.resume();
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    const tone = (freq, at, dur, type = 'triangle', vol = 0.5) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime + at);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
      osc.connect(gain).connect(master);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + dur + 0.05);
    };
    if (sound === 'alarm') {
      for (let i = 0; i < 4; i += 1) {
        tone(988, i * 0.28, 0.24, 'square', 0.32);
        tone(1319, i * 0.28 + 0.14, 0.24, 'square', 0.32);
      }
    } else if (sound === 'beep') {
      tone(1568, 0, 0.22, 'sine', 0.65);
      tone(1568, 0.3, 0.22, 'sine', 0.65);
    } else {
      tone(1047, 0, 0.35, 'triangle', 0.6);
      tone(1319, 0.16, 0.35, 'triangle', 0.6);
      tone(1568, 0.32, 0.5, 'triangle', 0.65);
    }
  } catch (_) {}
};

const textOn = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.72 ? '#202B38' : '#FFFFFF';
};

const AlertToast = ({ alert, onClose, stacked = false }) => {
  const played = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const seconds = parseInt(alert?.popupSeconds, 10) === 5 ? 5 : 10;
  const color = alert?.notificationColor || alert?.color || '#0FB9C6';
  const fg = textOn(color);

  useEffect(() => {
    if (!alert) return undefined;
    if (!played.current) {
      played.current = true;
      playSound(alert.sound ?? 'hint');
    }
    const timer = setTimeout(() => closeRef.current?.(), seconds * 1000);
    return () => clearTimeout(timer);
  }, [alert, seconds]);

  if (!alert) return null;
  const hasSpeed = alert.speed !== undefined && alert.speed !== null && alert.speed !== '';
  const line = { fontSize: 12, fontWeight: 500, lineHeight: 1.45, color: fg };

  return (
    <Box
      sx={{
        ...(stacked
          ? { position: 'relative', pointerEvents: 'auto' }
          : { position: 'fixed', top: 12, right: 12, zIndex: 9998 }),
        width: 292,
        maxWidth: 'calc(100vw - 24px)',
        bgcolor: color,
        color: fg,
        borderRadius: '9px',
        boxShadow: '0 8px 22px rgba(15,40,50,.24)',
        px: '12px',
        pt: '10px',
        pb: '12px',
        display: 'flex',
        gap: '9px',
        alignItems: 'flex-start',
        overflow: 'hidden',
        '@keyframes tlToastShrink': { from: { width: '100%' }, to: { width: '0%' } },
      }}
    >
      <NotificationsIcon sx={{ fontSize: 17, mt: '1px', flexShrink: 0, color: fg }} />
      <Box sx={{ flex: 1, minWidth: 0, pr: '12px' }}>
        <Typography sx={{ ...line, fontSize: 13, fontWeight: 700 }}>
          {alert.name || alert.alertTitle || alert.type || 'Alert'}
        </Typography>
        {!!alert.deviceName && <Typography sx={line}>Device: {alert.deviceName}</Typography>}
        {hasSpeed && <Typography sx={line}>Speed: {alert.speed}kph</Typography>}
        {!!(alert.geofenceName || alert.message) && (
          <Typography sx={line}>
            {alert.geofenceName ? `Geofence: ${alert.geofenceName}` : alert.message}
          </Typography>
        )}
        {!!alert.time && (
          <Typography sx={{ ...line, fontSize: 11, opacity: 0.85 }}>{alert.time}</Typography>
        )}
      </Box>
      <IconButton
        size="small"
        onClick={onClose}
        aria-label="Close"
        sx={{ position: 'absolute', top: 4, right: 4, color: fg, p: '2px' }}
      >
        <CloseIcon sx={{ fontSize: 15 }} />
      </IconButton>
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          height: 3,
          bgcolor: fg === '#FFFFFF' ? 'rgba(255,255,255,.85)' : 'rgba(32,43,56,.55)',
          animation: `tlToastShrink ${seconds}s linear forwards`,
        }}
      />
    </Box>
  );
};

export default AlertToast;
export { AlertToast, playSound, unlockAudio };