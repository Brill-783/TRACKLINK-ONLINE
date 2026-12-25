import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { shallowEqual, useSelector, useStore } from 'react-redux';
import { useLocation } from 'react-router-dom';
import AlertToast, { playSound, unlockAudio } from './AlertToast';
import { ALERT_EMAIL_FAILED_EVENT, ALERT_TRIGGER_EVENT, warmAlertLists } from './alertTrigger';
import {
  evaluatePositions,
  handleServerEvents,
  markEventsSeen,
  pollServerEvents,
  resetAlertState,
  warmAlerts,
} from './alertEvents';

const MAX_VISIBLE = 4;
// Toast is SHOWN only on these pages. On every other page it is silent
// visually, but the alert sound still plays and email/log still work.
const TOAST_ROUTES = new Set(['/objects', '/map', '/vehicles', '/alerts', '/history', '/geofences', '/geofence']);
const AUTH_ROUTES = new Set(['/login', '/forgot-password', '/reset-password']);
const normPath = (p) => String(p || '').replace(/\/+$/, '').toLowerCase() || '/';
const asList = (src) =>
  Array.isArray(src) ? src : src && typeof src === 'object' ? Object.values(src) : [];
const byId = (src, id) =>
  Array.isArray(src) ? src.find((x) => String(x?.id) === String(id)) : src?.[id];

const computePositions = (state) => {
  const merged = new Map();
  const sources = [
    state?.session?.positions,
    state?.positions?.items,
    state?.positions?.byId,
    state?.positions?.entities,
    Array.isArray(state?.positions) ? state.positions : null,
  ];
  sources.forEach((src) => {
    asList(src).forEach((pos) => {
      if (!pos || pos.deviceId == null) return;
      const prev = merged.get(pos.deviceId);
      const t = new Date(pos.serverTime || pos.fixTime || pos.deviceTime || 0).getTime();
      const prevT = prev
        ? new Date(prev.serverTime || prev.fixTime || prev.deviceTime || 0).getTime()
        : 0;
      if (!prev || t >= prevT) merged.set(pos.deviceId, pos);
    });
  });
  return [...merged.values()];
};

// The redux state is immutable: the same state object always gives the same merged list,
// so it is computed once per state instead of on every call.
let posCacheState = null;
let posCacheValue = [];
const allPositions = (state) => {
  if (state === posCacheState) return posCacheValue;
  posCacheValue = computePositions(state);
  posCacheState = state;
  return posCacheValue;
};

const allDevices = (state) => {
  const sources = [
    state?.devices?.items,
    state?.devices?.byId,
    state?.devices?.entities,
    state?.devices?.list,
    state?.objects?.items,
    state?.objects?.byId,
    state?.objects?.entities,
    state?.objects?.list,
    state?.units?.items,
    state?.units?.byId,
    state?.session?.devices,
  ];
  const merged = new Map();
  sources.forEach((src) => {
    asList(src).forEach((d) => {
      if (d && d.id != null) merged.set(String(d.id), d);
    });
  });
  if (window.__TL_OBJECTS_BY_ID__) {
    window.__TL_OBJECTS_BY_ID__.forEach((d, id) => {
      if (d && !merged.has(String(id))) merged.set(String(id), d);
    });
  }
  return merged;
};

// Lookups are built lazily and once, not on every call.
const makeCtx = (state) => {
  let devices = null;
  let byDevice = null;
  return {
    device: (id) => {
      if (!devices) devices = allDevices(state);
      return devices.get(String(id));
    },
    geofence: (id) =>
      byId(state?.geofences?.items, id) ||
      byId(state?.geofences?.byId, id) ||
      byId(state?.geofences?.entities, id) ||
      byId(state?.geofences?.list, id),
    position: (deviceId) => {
      if (!byDevice) {
        byDevice = new Map();
        allPositions(state).forEach((p) => byDevice.set(String(p.deviceId), p));
      }
      return byDevice.get(String(deviceId));
    },
  };
};

const AlertToastHost = () => {
  const [items, setItems] = useState([]);
  const store = useStore();
  const userId = useSelector((s) => s?.session?.user?.id ?? null);
  const events = useSelector(
    (s) => asList(s?.events?.items || s?.events?.list || s?.alerts?.events || s?.session?.events),
    shallowEqual,
  );
  const seededFor = useRef(undefined);
  const { pathname } = useLocation();
  const path = normPath(pathname);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const pathRef = useRef(path);
  const userRef = useRef(userId);
  pathRef.current = path;
  userRef.current = userId;

  // Ready only after successful login AND the brand loader is finished
  // (MainPage is mounted). Before that: no toast, no sound, no backlog alerts.
  useEffect(() => {
    if (userId == null || AUTH_ROUTES.has(path)) {
      readyRef.current = false;
      setReady(false);
      setItems([]);
      return undefined;
    }
    if (readyRef.current) return undefined;
    const check = () => {
      if (!document.getElementById('main-page-renderer')) return false;
      // First ready moment for this user: drop everything from before login/loading.
      resetAlertState();
      const st = store.getState();
      markEventsSeen(asList(st?.events?.items || st?.events?.list || st?.alerts?.events || st?.session?.events));
      seededFor.current = userId;
      readyRef.current = true;
      setReady(true);
      warmAlerts(userId);
      warmAlertLists();
      return true;
    };
    if (check()) return undefined;
    const timer = window.setInterval(() => { if (check()) window.clearInterval(timer); }, 100);
    return () => window.clearInterval(timer);
  }, [userId, path, store]);

  // Leaving the allowed pages hides any toast already on screen.
  useEffect(() => { if (!TOAST_ROUTES.has(path)) setItems([]); }, [path]);

  useEffect(() => {
    if (seededFor.current !== userId) {
      seededFor.current = userId;
      resetAlertState();
      markEventsSeen(events);
      return;
    }
    if (!ready || userId == null || !events.length) return;
    handleServerEvents(events, userId, makeCtx(store.getState()));
  }, [events, userId, store, ready]);

  useEffect(() => {
    if (!ready || userId == null) return undefined;
    let lastKey = '';
    const run = () => {
      const state = store.getState();
      const positions = allPositions(state);
      const key = positions
        .map((p) => `${p.deviceId}:${p.fixTime || p.deviceTime || ''}:${p.speed ?? ''}`)
        .join('|');
      if (key === lastKey) return;
      lastKey = key;
      evaluatePositions(positions, userId, makeCtx(state));
    };
    // The store changes many times a second (every position). Check at most ~3x a second.
    let pending = null;
    const schedule = () => {
      if (pending) return;
      pending = window.setTimeout(() => { pending = null; run(); }, 300);
    };
    const unsubscribe = store.subscribe(schedule);
    run();
    const timer = window.setInterval(run, 2000);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
      if (pending) window.clearTimeout(pending);
    };
  }, [store, userId, ready]);

  useEffect(() => {
    if (!ready || userId == null) return undefined;
    const poll = () => {
      if (document.hidden) return;
      pollServerEvents(userId, makeCtx(store.getState()));
    };
    poll();
    const timer = window.setInterval(poll, 1000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [store, userId, ready]);

  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      ['pointerdown', 'keydown', 'touchstart'].forEach((t) =>
        window.removeEventListener(t, unlock),
      );
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach((t) =>
      window.addEventListener(t, unlock),
    );
    return () =>
      ['pointerdown', 'keydown', 'touchstart'].forEach((t) =>
        window.removeEventListener(t, unlock),
      );
  }, []);

  useEffect(() => {
    const onTrigger = (e) => {
      const alert = e.detail;
      if (!alert || !readyRef.current || userRef.current == null) return;
      if (!TOAST_ROUTES.has(pathRef.current) || alert.popupSeconds === '') {
        playSound(alert.sound);
        return;
      }
      const entry = { ...alert, _key: `${Date.now()}-${Math.random()}` };
      setItems((list) => [entry, ...list].slice(0, MAX_VISIBLE));
    };
    window.addEventListener(ALERT_TRIGGER_EVENT, onTrigger);
    window.addEventListener('tracklink:toast', onTrigger);
    return () => window.removeEventListener(ALERT_TRIGGER_EVENT, onTrigger);
  }, []);

  useEffect(() => {
    let last = 0;
    const onEmailFailed = (e) => {
      if (!readyRef.current || userRef.current == null || !TOAST_ROUTES.has(pathRef.current)) return;
      if (Date.now() - last < 60000) return;
      last = Date.now();
      const entry = {
        name: 'Email not sent',
        message: e.detail?.message || 'Email could not be sent at the moment. Please try again later. If the problem continues, please contact support.',
        notificationColor: '#DC2626',
        popupSeconds: '10 s',
        sound: '',
        _key: `mail-${Date.now()}`,
      };
      setItems((list) => [entry, ...list].slice(0, MAX_VISIBLE));
    };
    window.addEventListener(ALERT_EMAIL_FAILED_EVENT, onEmailFailed);
    return () => window.removeEventListener(ALERT_EMAIL_FAILED_EVENT, onEmailFailed);
  }, []);

  const close = useCallback(
    (key) => setItems((list) => list.filter((i) => i._key !== key)),
    [],
  );

  if (!items.length) return null;
  return (
    <Box
      sx={{
        position: 'fixed',
        top: 12,
        right: 12,
        zIndex: 5000,
        display: 'flex',
        flexDirection: 'column',
        gap: '7px',
        pointerEvents: 'none',
      }}
    >
      {items.map((item) => (
        <AlertToast key={item._key} stacked alert={item} onClose={() => close(item._key)} />
      ))}
    </Box>
  );
};

export default AlertToastHost;