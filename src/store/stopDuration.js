import { useEffect, useState } from 'react';
import { getPositionTimestamp } from '../map/Objectsmaker/mapPositionUtils';

const MOVING_KPH = 1;
const HISTORY_WINDOW_MS = 24 * 60 * 60 * 1000;

// deviceId -> { since: ms | null, moving: boolean, hydrated: boolean, loading: Promise | null }
const states = new Map();

const parseBool = (val) => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const v = val.trim().toLowerCase();
    return v === 'true' || v === '1' || v === 'yes' || v === 'on';
  }
  return false;
};

export const getSpeedKph = (position) => {
  if (!position) return 0;
  if (position.speedKph != null && Number.isFinite(Number(position.speedKph))) {
    return Math.max(0, Number(position.speedKph));
  }
  const knots = Number(position.speed);
  return Number.isFinite(knots) ? Math.max(0, knots * 1.852) : 0;
};

export const isPositionMoving = (position) => {
  if (!position) return false;
  const attrs = position.attributes || {};
  const speedKph = getSpeedKph(position);
  const ignitionOn =
    attrs.ignition !== undefined
      ? parseBool(attrs.ignition)
      : attrs.acc !== undefined
        ? parseBool(attrs.acc)
        : true;
  const motion = attrs.motion !== undefined ? parseBool(attrs.motion) : false;
  return ignitionOn && (speedKph > MOVING_KPH || (motion && speedKph > 0.3));
};

const getState = (id) => {
  let state = states.get(id);
  if (!state) {
    state = { since: null, moving: false, hydrated: false, loading: null };
    states.set(id, state);
  }
  return state;
};

const observe = (id, moving, fixTs) => {
  const state = getState(id);
  if (moving) {
    state.moving = true;
    state.since = null;
    state.hydrated = true;
    return;
  }
  state.moving = false;
  if (state.since == null) {
    state.since = fixTs > 0 ? Math.min(fixTs, Date.now()) : Date.now();
  }
};

// Looks back through the last 24h of positions to find when the vehicle actually stopped,
// so the duration is right even when the popup is opened long after the stop began.
const hydrate = async (id) => {
  const state = getState(id);
  if (state.hydrated || state.loading || state.moving) return false;

  const to = new Date();
  const from = new Date(to.getTime() - HISTORY_WINDOW_MS);
  const url =
    `/api/positions?deviceId=${encodeURIComponent(id)}` +
    `&from=${encodeURIComponent(from.toISOString())}` +
    `&to=${encodeURIComponent(to.toISOString())}`;

  state.loading = fetch(url, { headers: { Accept: 'application/json' }, credentials: 'include' })
    .then((r) => (r.ok ? r.json() : []))
    .then((list) => {
      if (!Array.isArray(list) || list.length === 0 || state.moving) return false;

      const sorted = [...list].sort((a, b) => getPositionTimestamp(a) - getPositionTimestamp(b));
      let lastMoving = -1;
      for (let i = sorted.length - 1; i >= 0; i -= 1) {
        if (getSpeedKph(sorted[i]) > MOVING_KPH) {
          lastMoving = i;
          break;
        }
      }

      if (lastMoving === sorted.length - 1) return false;

      const startPos = sorted[lastMoving + 1];
      const startTs = getPositionTimestamp(startPos);
      if (startTs > 0 && (state.since == null || startTs < state.since)) {
        state.since = startTs;
        return true;
      }
      return false;
    })
    .catch(() => false)
    .finally(() => {
      state.hydrated = true;
      state.loading = null;
    });

  return state.loading;
};

export const formatStopDuration = (ms) => {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';
  const totalSec = Math.floor(ms / 1000);
  if (totalSec <= 0) return '0s';
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hrs > 0) parts.push(`${hrs}h`);
  if (mins > 0) parts.push(`${mins}min`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);
  return parts.join(' ');
};

export default function useStopDuration(deviceId, position, nowMs) {
  const [, bump] = useState(0);

  const moving = isPositionMoving(position);
  const fixTs = getPositionTimestamp(position);

  useEffect(() => {
    if (deviceId == null) return undefined;
    let cancelled = false;
    observe(deviceId, moving, fixTs);
    if (!moving) {
      Promise.resolve(hydrate(deviceId)).then((changed) => {
        if (changed && !cancelled) bump((n) => n + 1);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [deviceId, moving, fixTs]);

  const state = deviceId != null ? states.get(deviceId) : null;
  if (moving || !state || state.since == null) {
    return { isMoving: moving, durationMs: 0, label: '0s' };
  }

  const durationMs = Math.max(0, nowMs - state.since);
  return { isMoving: false, durationMs, label: formatStopDuration(durationMs) };
}