import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  GlobalStyles,
  Paper,
  Typography,
} from '@mui/material';
import Loader from '../loader/AppLoader';

const ACCENT = 'var(--tl-btn-accent, var(--tl-accent, #20AAB2))';
const ACCENT_DARK = 'color-mix(in srgb, var(--tl-btn-accent, #20AAB2) 82%, #000)';
const INK = '#30313D';
const MUTED = '#6B7485';
const LINK = 'var(--tl-btn-accent, var(--tl-accent, #20AAB2))';
const FONT = 'Roboto, system-ui, -apple-system, sans-serif';

const WALLPAPERS = [
  '/wallpaper.jpg',
  '/wallpaper.png',
  '/background.jpg',
  '/wallpaper.jpeg',
  '/wallpaper.webp',
];

const LOGIN_LOADER_MS = 4500;
const RESET_LOADER_MS = 3500;
const MAX_ASSET_WAIT = 2500;

let initialLoadDone = false;

const u = (px, min = 0) => `max(${min}px, ${(px / 5.4).toFixed(3)}cqw)`;

const labelSx = {
  display: 'block',
  mb: 1.5,
  fontSize: u(16, 14),
  fontWeight: 400,
  color: INK,
  fontFamily: FONT,
};

const fieldSx = {
  '& .MuiOutlinedInput-root': {
    height: u(53, 46),
    borderRadius: u(14, 12),
    backgroundColor: '#ffffff',
    fontSize: u(18, 16),
    fontWeight: 400,
    '& fieldset': { borderColor: '#DDE3E8' },
    '&:hover fieldset': { borderColor: '#C5CAD3' },
    '&.Mui-focused fieldset': { borderColor: ACCENT, borderWidth: 1.5 },
  },
  '& .MuiOutlinedInput-input': {
    padding: `0 ${u(18, 14)}`,
    height: '100%',
    boxSizing: 'border-box',
    '&:-webkit-autofill': {
      WebkitBoxShadow: '0 0 0 100px #ffffff inset',
      borderRadius: u(14, 12),
    },
    '&::placeholder': { color: '#C5CAD3', opacity: 1 },
  },
};

const buttonSx = {
  mt: 0.5,
  height: u(55, 48),
  borderRadius: '999px',
  textTransform: 'none',
  fontFamily: FONT,
  fontSize: u(18, 16),
  fontWeight: 500,
  backgroundColor: ACCENT,
  '&:hover': { backgroundColor: ACCENT_DARK },
  '&.Mui-disabled': {
    backgroundColor: 'color-mix(in srgb, var(--tl-btn-accent, #20AAB2) 42%, #fff)',
    color: '#ffffff',
  },
};

const GLOBAL_STYLES = {
  'html, body, #root': {
    margin: 0,
    padding: 0,
    width: '100%',
    minHeight: '100dvh',
    overflowX: 'hidden',
    fontFamily: FONT,
    backgroundColor: '#ffffff',
  },
  body: { overflowY: 'auto !important' },
  '@media (max-width: 899.95px), (pointer: coarse)': {
    'input, textarea, select': {
      fontSize: '16px !important',
    },
  },
};

const pickSharpestWallpaper = (candidates, isActive, onDone) => {
  const results = [];
  let pending = candidates.length;

  const finish = () => {
    pending -= 1;
    if (pending > 0 || !isActive()) return;
    if (!results.length) {
      onDone(null);
      return;
    }
    results.sort((a, b) => b.area - a.area);
    onDone(results[0].src);
  };

  candidates.forEach((src) => {
    const img = new Image();
    img.onload = () => {
      results.push({ src, area: img.naturalWidth * img.naturalHeight });
      finish();
    };
    img.onerror = finish;
    img.src = src;
  });
};

const LoginLayout = ({
  children,
  headerActions,
  loadingScreen = false,
  loadingMs = LOGIN_LOADER_MS,
  footerText,
}) => {
  const skipLoader = useMemo(() => initialLoadDone && !loadingScreen, [loadingScreen]);

  const [wallpaper, setWallpaper] = useState(null);
  const [assetsReady, setAssetsReady] = useState(false);
  const [cardReady, setCardReady] = useState(skipLoader);

  useEffect(() => {
    let active = true;
    const cap = window.setTimeout(() => {
      if (active) setAssetsReady(true);
    }, MAX_ASSET_WAIT);

    pickSharpestWallpaper(
      WALLPAPERS,
      () => active,
      (src) => {
        if (!active) return;
        setWallpaper(src);
        setAssetsReady(true);
      },
    );

    return () => {
      active = false;
      window.clearTimeout(cap);
    };
  }, []);

  useEffect(() => {
    if (skipLoader || !assetsReady) return undefined;
    const timer = window.setTimeout(() => {
      initialLoadDone = true;
      setCardReady(true);
    }, loadingMs);
    return () => window.clearTimeout(timer);
  }, [skipLoader, assetsReady, loadingMs]);

  const caption = footerText || 'Technology That Keeps You Connected.';
  const showLoader = loadingScreen || !cardReady;
  const wallpaperOpacity = !wallpaper ? 0 : showLoader ? 0.65 : 1;

  return (
    <Box
      component="main"
      sx={{
        position: 'relative',
        width: '100%',
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        px: { xs: 1.5, sm: 3 },
        py: { xs: 2, sm: 4 },
        fontFamily: FONT,
      }}
    >
      <GlobalStyles styles={GLOBAL_STYLES} />

      <Box
        sx={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          backgroundImage: wallpaper ? `url("${wallpaper}")` : 'none',
          backgroundSize: 'cover',
          backgroundPosition: 'center center',
          backgroundRepeat: 'no-repeat',
          opacity: wallpaperOpacity,
          transition: 'opacity 1.2s ease',
          pointerEvents: 'none',
        }}
      />

      {headerActions && (
        <Box sx={{ position: 'fixed', top: 14, right: 14, zIndex: 15, display: 'flex', gap: 1 }}>
          {headerActions}
        </Box>
      )}

      {showLoader ? (
        <Loader />
      ) : (
        <Box
          sx={{
            position: 'relative',
            zIndex: 2,
            width: 'min(100%, 540px)',
            containerType: 'inline-size',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            animation: 'cardFadeIn 0.6s ease both',
            '@keyframes cardFadeIn': {
              from: { opacity: 0 },
              to: { opacity: 1 },
            },
          }}
        >
          <Paper
            elevation={0}
            sx={{
              width: '100%',
              p: `${u(32, 22)} ${u(36, 20)} ${u(30, 20)}`,
              boxSizing: 'border-box',
              borderRadius: u(24, 18),
              backgroundColor: '#ffffff',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                mb: u(24, 18),
              }}
            >
              <Box
                component="img"
                src="/logo.png"
                alt="TrackLink"
                sx={{
                  height: u(38, 28),
                  width: 'auto',
                  maxWidth: '100%',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            </Box>

            {children}
          </Paper>

          <Typography
            sx={{
              mt: 2,
              px: 1,
              textAlign: 'center',
              fontFamily: FONT,
              fontSize: u(16, 13),
              fontWeight: 400,
              color: 'rgba(255, 255, 255, 0.95)',
              textShadow: '0 1px 6px rgba(0, 0, 0, 0.65)',
            }}
          >
            {caption}
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export {
  ACCENT,
  ACCENT_DARK,
  INK,
  MUTED,
  LINK,
  FONT,
  LOGIN_LOADER_MS,
  RESET_LOADER_MS,
  u,
  labelSx,
  fieldSx,
  buttonSx,
};
export default LoginLayout;