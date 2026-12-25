import React, { useEffect, useState } from 'react';
import { Box, keyframes } from '@mui/material';
import { BRAND, FONT_FAMILY } from './brand';

/*
 * Load sequence (same as Brevo):
 *   1. Splash   white page, the wordmark fades in and fills letter by letter.
 *   2. Shell    teal skeleton of the sidebar + header with a small circle in the content
 *               area, while the session and the first data are fetched in the background.
 *   3. Page     the real sidebar appears and the page shows ITS skeleton (RouteGate) while
 *               the page's own data is fetched underneath.
 *   4. Content  the skeleton goes away and the data is already there.
 */

const { splash: S } = BRAND;

const rise = keyframes`
  from { opacity: 0; transform: translateY(6px) scale(0.98); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
`;
// One soft-edged sweep across the whole word (mask slides left to right).
const sweep = keyframes`
  from { -webkit-mask-position: 100% 0; mask-position: 100% 0; }
  to   { -webkit-mask-position: 0% 0;   mask-position: 0% 0; }
`;
const fadeOut = keyframes`
  from { opacity: 1; }
  to   { opacity: 0; }
`;
const spoke = keyframes`
  from { opacity: 1; }
  to   { opacity: 0.2; }
`;
const shimmer = keyframes`
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
`;

/* ---------- 1. Splash ---------- */

const WORD = [
  ...'Track'.split('').map((ch) => ({ ch, solid: '#263238', pale: S.wordPaleDark })),
  ...'Link'.split('').map((ch) => ({ ch, solid: BRAND.primary, pale: S.wordPaleTeal })),
];

const INTRO = 0.5; // seconds: pale wordmark fades in and rises
const SWEEP_START = 0.45; // seconds: when the colour starts filling in
const SWEEP = 1.3; // seconds: the colour fills from left to right
const HOLD = 0.7; // seconds: the finished wordmark stays on screen
const EXIT = 0.35; // seconds: splash fades out

// Total time the splash is on screen before it starts leaving.
export const SPLASH_MS = Math.round((SWEEP_START + SWEEP + HOLD) * 1000);

const Letters = ({ solid }) => (
  <>
    {WORD.map(({ ch, solid: dark, pale }, i) => (
      <span key={i} style={{ color: solid ? dark : pale }}>{ch}</span>
    ))}
  </>
);

export const TrackLinkWordmark = ({ size = 'clamp(34px, 9.5vw, 72px)' }) => (
  <Box
    role="img"
    aria-label={BRAND.name}
    sx={{
      position: 'relative',
      display: 'inline-block',
      whiteSpace: 'nowrap',
      fontFamily: FONT_FAMILY,
      fontSize: size,
      fontWeight: 700,
      lineHeight: 1,
      letterSpacing: '-0.03em',
      userSelect: 'none',
      animation: `${rise} ${INTRO}s cubic-bezier(0.2, 0.7, 0.2, 1) both`,
      '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
    }}
  >
    {/* Pale outline of the word, always visible */}
    <Box component="span" aria-hidden="true">
      <Letters />
    </Box>
    {/* Full colour on top, revealed by the sweep */}
    <Box
      component="span"
      aria-hidden="true"
      sx={{
        position: 'absolute',
        left: 0,
        top: 0,
        whiteSpace: 'nowrap',
        WebkitMaskImage: 'linear-gradient(90deg, #000 42%, transparent 58%)',
        maskImage: 'linear-gradient(90deg, #000 42%, transparent 58%)',
        WebkitMaskSize: '250% 100%',
        maskSize: '250% 100%',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: '100% 0',
        maskPosition: '100% 0',
        animation: `${sweep} ${SWEEP}s cubic-bezier(0.65, 0, 0.35, 1) ${SWEEP_START}s forwards`,
        '@media (prefers-reduced-motion: reduce)': {
          animation: 'none',
          WebkitMaskImage: 'none',
          maskImage: 'none',
        },
      }}
    >
      <Letters solid />
    </Box>
  </Box>
);

export const TrackLinkSplash = ({ leaving = false }) => (
  <Box
    sx={{
      position: 'fixed',
      inset: 0,
      zIndex: 2100,
      bgcolor: S.bg,
      display: 'grid',
      placeItems: 'center',
      minHeight: '100dvh',
      px: 2,
      pt: 'env(safe-area-inset-top, 0px)',
      pb: 'env(safe-area-inset-bottom, 0px)',
      boxSizing: 'border-box',
      pointerEvents: leaving ? 'none' : 'auto',
      animation: leaving ? `${fadeOut} ${EXIT}s ease-in forwards` : 'none',
    }}
  >
    <TrackLinkWordmark />
  </Box>
);

/* ---------- 2. Skeleton ---------- */

// iOS-style spinner: 12 spokes that fade round in a circle (same look as the refresh
// indicator at the top of the page). No ring.
const SPOKES = 12;
export const Spinner = ({ size = 36, color = '#8E96A3' }) => (
  <Box
    role="progressbar"
    aria-label="Loading"
    sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}
  >
    {Array.from({ length: SPOKES }).map((_, i) => (
      <Box
        key={i}
        component="span"
        aria-hidden="true"
        sx={{
          position: 'absolute',
          left: '50%',
          top: 0,
          width: size * 0.09,
          height: size * 0.28,
          ml: `${-size * 0.045}px`,
          borderRadius: `${size * 0.05}px`,
          bgcolor: color,
          opacity: 0.2,
          transformOrigin: `50% ${size / 2}px`,
          transform: `rotate(${i * (360 / SPOKES)}deg)`,
          animation: `${spoke} 1s linear infinite`,
          animationDelay: `${-(1 - i / SPOKES)}s`,
          '@media (prefers-reduced-motion: reduce)': { animationDuration: '2s' },
        }}
      />
    ))}
  </Box>
);

export const Bone = ({ w = '100%', h = 12, r = 6, tint = false, sx }) => (
  <Box
    aria-hidden="true"
    sx={{
      width: w,
      height: h,
      borderRadius: `${r}px`,
      flexShrink: 0,
      background: tint
        ? `linear-gradient(90deg, ${S.skeletonTeal} 25%, ${S.skeletonTealShine} 50%, ${S.skeletonTeal} 75%)`
        : `linear-gradient(90deg, ${S.skeleton} 25%, ${S.skeletonShine} 50%, ${S.skeleton} 75%)`,
      backgroundSize: '200% 100%',
      animation: `${shimmer} 1.3s ease-in-out infinite`,
      '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      ...sx,
    }}
  />
);

const SidebarSkeleton = () => (
  <Box
    sx={{
      flexShrink: 0,
      height: '100%',
      width: { xs: S.sidebarPhone, md: S.sidebarRail, lg: S.sidebarWide },
      borderRight: `1px solid ${BRAND.border}`,
      display: 'flex',
      flexDirection: 'column',
      bgcolor: BRAND.sidebar,
    }}
  >
    <Box
      sx={{
        height: S.headerHeight,
        flexShrink: 0,
        px: 1.75,
        display: 'flex',
        alignItems: 'center',
        justifyContent: { xs: 'center', lg: 'flex-start' },
      }}
    >
      {/* Solid brand block where the logo will be */}
      <Box sx={{ width: { xs: 22, lg: 86 }, height: 20, borderRadius: '6px', bgcolor: BRAND.primary }} />
    </Box>
    <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', p: '8px 8px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {Array.from({ length: 12 }).map((_, i) => (
        <Bone key={i} tint w="100%" h={22} r={8} sx={{ opacity: i === 0 ? 1 : 0.85 }} />
      ))}
    </Box>
    <Box sx={{ p: '8px 8px 12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {[0, 1].map((i) => (
        <Bone key={i} tint w="100%" h={22} r={8} />
      ))}
    </Box>
  </Box>
);

/** Whole-screen skeleton: sidebar + header placeholders, circle in the content area. */
export const TrackLinkSkeletonShell = () => (
  <Box
    sx={{
      position: 'fixed',
      inset: 0,
      zIndex: 2000,
      bgcolor: BRAND.shell,
      display: 'flex',
      fontFamily: FONT_FAMILY,
    }}
  >
    <SidebarSkeleton />
    <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', bgcolor: BRAND.shell }}>
      <Box sx={{ height: S.headerHeight, flexShrink: 0, px: 2, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
        <Bone w={96} h={20} r={8} tint sx={{ display: { xs: 'none', sm: 'block' } }} />
        <Bone w={24} h={24} r={8} tint />
        <Bone w={24} h={24} r={8} tint />
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center' }}>
        <Spinner size={32} />
      </Box>
    </Box>
  </Box>
);

// A cached user means the sidebar is coming, so the shell skeleton is the right preview.
// With no cached user we may be heading to the login page, so only the circle is shown.
const looksSignedIn = () => {
  try {
    return Boolean(localStorage.getItem('tl_cached_user'));
  } catch {
    return false;
  }
};

/** Nobody is signed in yet: just the circle on white, then the login page. No skeleton. */
export const TrackLinkSpinnerScreen = () => (
  <Box
    sx={{
      position: 'fixed',
      inset: 0,
      zIndex: 2000,
      bgcolor: S.bg,
      display: 'grid',
      placeItems: 'center',
      minHeight: '100dvh',
    }}
  >
    <Spinner size={40} />
  </Box>
);

/**
 * Loading screen for the first load AND right after login: the shell skeleton.
 * The data is fetched while it shows, then the page appears already complete.
 */
export const TrackLinkPending = () => (looksSignedIn() ? <TrackLinkSkeletonShell /> : <TrackLinkSpinnerScreen />);

/** Centred circle inside the content area (a page chunk still downloading). */
export const TrackLinkContentSpinner = () => (
  <Box sx={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%', minHeight: 240, bgcolor: BRAND.shell }}>
    <Spinner size={36} />
  </Box>
);

/* ---------- Gate ---------- */

/**
 * Wrap the app once.
 *   <TrackLinkAppLoader ready={isReady}>...</TrackLinkAppLoader>
 * The app starts loading underneath the splash, so the splash costs no load time.
 * `ready` must only turn true when the session AND the first data are loaded,
 * so the content that replaces the skeleton is complete.
 */
export const TrackLinkAppLoader = ({ ready = true, minSplashMs = SPLASH_MS, children }) => {
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setLeaving(true), minSplashMs);
    const t2 = setTimeout(() => setGone(true), minSplashMs + EXIT * 1000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [minSplashMs]);

  return (
    <>
      {children}
      {/* The shell skeleton sits under the splash, so the splash fades straight into it */}
      {leaving && !ready && <TrackLinkPending />}
      {!gone && <TrackLinkSplash leaving={leaving} />}
    </>
  );
};

export default TrackLinkAppLoader;