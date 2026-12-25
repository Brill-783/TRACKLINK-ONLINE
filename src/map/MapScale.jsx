import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { useMap } from './MapView';
import { BRAND } from '../brand';

const GREY = {
  200: '#E2E8F0',
  900: '#0F172A',
};

const FONT_FAMILY = "'Inter', 'Google Sans Text', 'Roboto', Arial, sans-serif";
const TARGET_PX = 100;

const metersPerPixel = (lat, zoom) =>
  (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

const niceDistance = (meters) => {
  const power = 10 ** Math.floor(Math.log10(meters));
  const fraction = meters / power;
  return (fraction >= 5 ? 5 : fraction >= 2 ? 2 : 1) * power;
};

const formatDistance = (meters) =>
  meters >= 1000 ? `${meters / 1000} km` : `${meters} m`;

const MapScale = () => {
  const { map } = useMap() || {};
  const [scale, setScale] = useState(null);

  useEffect(() => {
    if (!map || typeof map.addListener !== 'function') return undefined;

    const update = () => {
      const center = map.getCenter?.();
      const zoom = map.getZoom?.();
      const lat = typeof center?.lat === 'function' ? center.lat() : center?.lat;
      if (!Number.isFinite(lat) || !Number.isFinite(zoom)) return;

      const perPixel = metersPerPixel(lat, zoom);
      const meters = niceDistance(perPixel * TARGET_PX);
      const width = Math.round(meters / perPixel);
      const label = formatDistance(meters);

      // Same scale as before: do not re-render.
      setScale((prev) => (prev && prev.width === width && prev.label === label ? prev : { width, label }));
    };

    update();
    const listeners = [
      map.addListener('zoom_changed', update),
      map.addListener('idle', update),
    ];
    return () => listeners.forEach((listener) => listener?.remove?.());
  }, [map]);

  if (!scale) return null;

  const accent = BRAND.primary || '#00bfda';

  return (
    <Box
      aria-label={`Map scale ${scale.label}`}
      sx={{
        position: 'absolute',
        left: 'calc(var(--tl-panel-offset, 12px) + env(safe-area-inset-left, 0px))',
        bottom: 'calc(10px + var(--tl-status-bar-h, 0px))',
        zIndex: 900,
        pointerEvents: 'none',
        display: { xs: 'none', sm: 'flex' },
        flexDirection: 'column',
        alignItems: 'center',
        gap: '3px',
        px: 1,
        py: 0.4,
        borderRadius: '7px',
        backgroundColor: 'rgba(255, 255, 255, 0.94)',
        border: `1px solid ${GREY[200]}`,
        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        fontWeight: 600,
        lineHeight: 1.1,
        color: GREY[900],
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <span>{scale.label}</span>
      <Box
        sx={{
          width: scale.width,
          height: 6,
          boxSizing: 'border-box',
          borderLeft: `2px solid ${accent}`,
          borderRight: `2px solid ${accent}`,
          borderBottom: `2px solid ${accent}`,
        }}
      />
    </Box>
  );
};

export default MapScale;