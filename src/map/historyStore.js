import { useSyncExternalStore } from 'react';

/* Tiny shared store between the History page (panel) and HistoryMapLayer (map).
   The History page publishes what to draw; the layer only draws it.
   The live vehicle markers never read or write this store. */

const EMPTY = Object.freeze({
  deviceId: null,
  deviceName: '',
  positions: Object.freeze([]),
  stops: Object.freeze([]),
  events: Object.freeze([]),
  index: 0,
});

let state = EMPTY;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const setHistoryState = (patch) => {
  state = { ...state, ...patch };
  emit();
};

export const resetHistoryState = () => {
  state = EMPTY;
  emit();
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getSnapshot = () => state;

export const useHistoryState = () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

/* ---------- helpers shared by the page and the layer ---------- */

export const positionTime = (p) =>
  new Date(p?.fixTime || p?.deviceTime || p?.serverTime).getTime();

/* Returns a function: event -> index of its position in `positions` (or -1). */
export const buildEventMatcher = (positions) => {
  const idIndex = new Map();
  const times = positions.map((p, i) => {
    idIndex.set(String(p.id), i);
    return positionTime(p);
  });
  return (ev) => {
    if (!positions.length) return -1;
    if (ev?.positionId != null && idIndex.has(String(ev.positionId))) {
      return idIndex.get(String(ev.positionId));
    }
    const ts = new Date(ev?.eventTime || ev?.serverTime).getTime();
    if (!Number.isFinite(ts)) return -1;
    let best = -1;
    let bestDiff = Infinity;
    times.forEach((t, i) => {
      const d = Math.abs(t - ts);
      if (d < bestDiff) {
        bestDiff = d;
        best = i;
      }
    });
    return best;
  };
};

export const humanizeType = (type) => {
  if (!type) return 'Event';
  const spaced = String(type).replace(/([A-Z])/g, ' $1').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

/* Opens the same event popup the live map uses (EventMapPopup listens for this). */
export const openEventPopup = (ev, position, unitName) => {
  if (!position) return;
  window.dispatchEvent(
    new CustomEvent('tl:event-map-popup', {
      detail: {
        ...ev,
        deviceId: ev.deviceId ?? position.deviceId,
        unitName,
        typeLabel: humanizeType(ev.type),
        eventTime: ev.eventTime || ev.serverTime,
        latitude: position.latitude,
        longitude: position.longitude,
        altitude: position.altitude,
        speed: position.speed != null ? Number(position.speed) * 1.852 : undefined,
        address: position.address || '',
      },
    }),
  );
};