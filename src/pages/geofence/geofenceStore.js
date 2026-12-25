import { useSyncExternalStore } from 'react';

const EMPTY = Object.freeze({ geofences: [], focus: { id: null, key: null }, draw: null });
let state = EMPTY;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => state;

export const setGeofenceMap = (patch) => { state = { ...state, ...patch }; emit(); };
export const resetGeofenceMap = () => { state = EMPTY; emit(); };
export const useGeofenceMap = () => useSyncExternalStore(subscribe, snapshot, snapshot);
