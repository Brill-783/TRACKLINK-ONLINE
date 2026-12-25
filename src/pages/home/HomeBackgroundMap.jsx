import React, { useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';

const MAP_CONFIG_ENDPOINT = '/api/map-config';

const resolveHereApiKey = async () => {
  const envKey =
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_HERE_API_KEY) ||
    window.__TL_HERE_API_KEY__ ||
    '';
  if (envKey) return String(envKey).trim();

  try {
    const res = await fetch(MAP_CONFIG_ENDPOINT, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return '';
    const cfg = await res.json();
    return cfg?.hereApiKey ? String(cfg.hereApiKey).trim() : '';
  } catch {
    return '';
  }
};

const HomeBackgroundMap = () => {
  const ref = useRef(null);
  const inst = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let timer;

    const load = async () => {
      try {
        const key = await resolveHereApiKey();
        if (!key || !active || !ref.current) return;

        if (!window.H) {
          const add = (id, src) =>
            new Promise((resolve) => {
              if (document.getElementById(id)) {
                resolve();
                return;
              }
              const s = document.createElement('script');
              s.id = id;
              s.src = src;
              s.async = true;
              s.onload = resolve;
              s.onerror = resolve;
              document.body.appendChild(s);
            });

          const cssId = 'here-maps-css';
          if (!document.getElementById(cssId)) {
            const link = document.createElement('link');
            link.id = cssId;
            link.rel = 'stylesheet';
            link.href = 'https://js.api.here.com/v3/3.1/mapsjs-ui.css';
            document.head.appendChild(link);
          }

          await add('here-maps-core', 'https://js.api.here.com/v3/3.1/mapsjs-core.js');
          await Promise.all(
            ['mapsjs-service.js', 'mapsjs-mapevents.js', 'mapsjs-ui.js'].map((f) =>
              add(`here-${f}`, `https://js.api.here.com/v3/3.1/${f}`),
            ),
          );
        }

        if (!active || !ref.current || !window.H?.service?.Platform) return;

        const platform = new window.H.service.Platform({ apikey: key });
        const layers = platform.createDefaultLayers();
        const map = new window.H.Map(ref.current, layers.vector.normal.map, {
          center: { lat: -15.3875, lng: 28.3228 },
          zoom: 11,
          pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        });

        try {
          const sat = layers.raster?.satellite?.map || layers.vector?.satellite?.map;
          if (sat) map.setBaseLayer(sat);
        } catch {}

        if (window.H.mapevents?.MapEvents) {
          const ev = new window.H.mapevents.MapEvents(map);
          new window.H.mapevents.Behavior(ev);
        }

        const onResize = () => map.getViewPort().resize();
        window.addEventListener('resize', onResize);
        inst.current = { map, onResize };
        setReady(true);
      } catch {
        setReady(false);
      }
    };

    timer = setTimeout(load, 500);

    return () => {
      active = false;
      clearTimeout(timer);
      if (inst.current) {
        window.removeEventListener('resize', inst.current.onResize);
        try {
          inst.current.map.dispose();
        } catch {}
        inst.current = null;
      }
    };
  }, []);

  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        zIndex: 0,
        overflow: 'hidden',
        background: 'linear-gradient(160deg, #EAF6F6, #F2F7F9 45%, #E9EEF2)',
      }}
    >
      <Box
        ref={ref}
        sx={{
          width: '100%',
          height: '100%',
          opacity: ready ? 1 : 0,
          transition: 'opacity 0.4s',
        }}
      />
    </Box>
  );
};

export default HomeBackgroundMap;