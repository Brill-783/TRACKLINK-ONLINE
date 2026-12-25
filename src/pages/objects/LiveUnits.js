import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { getSpeedKnots, isTrueFlag, parseTimestampMs } from './deviceStatus';
let serverOffsetMs = 0;
export const setServerTimeOffset = (offsetMs) => { serverOffsetMs = Number(offsetMs) || 0; };
export const getServerTimeOffset = () => serverOffsetMs;
export const syncServerTime = (serverTime) => {
  const ms = parseTimestampMs(serverTime);
  if (ms !== null) serverOffsetMs = ms - Date.now();
  return serverOffsetMs;
};
export const getNowMs = () => Date.now() + serverOffsetMs;
export const getSyncedTimeMs = getNowMs;
export const useServerTime = (intervalMs = 1000) => {
  const [now, setNow] = useState(() => getNowMs());
  useEffect(() => {
    const id = window.setInterval(() => setNow(getNowMs()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
};
export const useNow = (intervalMs = 5000) => {
  const [now, setNow] = useState(() => getNowMs());
  useEffect(() => {
    const id = window.setInterval(() => setNow(getNowMs()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
};
const eventsByDevice = new Map();
export const ingestDeviceEvents = (events, deviceId) => {
  if (!Array.isArray(events)) return;
  const key = deviceId != null ? String(deviceId) : 'all';
  const prev = eventsByDevice.get(key) || [];
  const next = [...prev, ...events].slice(-500);
  eventsByDevice.set(key, next);
  try {
    window.dispatchEvent(new CustomEvent('tracklink:device-events', { detail: { deviceId, events } }));
  } catch (e) {}
};
export const getDeviceEvents = (deviceId) => {
  if (deviceId == null) return [];
  return eventsByDevice.get(String(deviceId)) || [];
};
export const useLivePositions = () => {
  const positions = useSelector((state) => state.session?.positions || state.positions?.items || state.positions || {});
  return positions || {};
};
export const getStopInfo = (device, position, nowMs = getNowMs()) => {
  if (!position) return { durationMs: null, verb: '', label: '' };
  const fixMs = parseTimestampMs(position.fixTime) || parseTimestampMs(position.deviceTime) || parseTimestampMs(position.serverTime);
  if (!fixMs) return { durationMs: null, verb: '', label: '' };
  const durationMs = Math.max(0, nowMs - fixMs);
  const moving = getSpeedKnots(position) * 1.852 > 1 && position.attributes?.motion !== false && position.attributes?.motion !== 'false';
  const totalSeconds = Math.floor(durationMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const label = hours > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}m` : minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, '0')}s` : `${seconds}s`;
  return { durationMs, verb: moving ? 'Moving for' : 'Parked for', label };
};
export const useStopInfo = (device, position, intervalMs = 5000) => {
  const now = useNow(intervalMs);
  return getStopInfo(device, position, now);
};
export default getNowMs;
