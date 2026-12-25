import triggerAlert, { resetTriggerState } from './alertTrigger';
import { loadAlerts } from './alertsApi';

const ALARM_MAP = { 'Low battery': 'lowBattery', SOS: 'sos', 'Fuel (Fill/Theft)': 'fuelLeak' };
const STALE_MS = 5 * 60 * 1000;
const POLL_OVERLAP_MS = 5000;
const OVER_STORAGE_KEY = 'tl_alert_overspeed_state';

const readOver = () => {
  try { return JSON.parse(sessionStorage.getItem(OVER_STORAGE_KEY) || '{}'); } catch (_) { return {}; }
};
const writeOver = () => {
  try { sessionStorage.setItem(OVER_STORAGE_KEY, JSON.stringify(overState)); } catch (_) {}
};

let cache = { at: 0, list: [], user: null };
let overState = readOver();
let lastPoll = Date.now();
const seen = new Set();

const toKph = (v) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? undefined : Math.round(Number(v) * 1.852));

// Event positions are shared with the map form (same store), fetched in ONE batched request.
const posStore = () => (window.__TL_EVENT_POS__ = window.__TL_EVENT_POS__ || new Map());
const fetchPositions = async (ids) => {
  const store = posStore();
  const missing = [...new Set(ids.filter(Boolean).map(String))].filter((id) => !store.has(id));
  if (!missing.length) return;
  try {
    const res = await fetch(`/api/positions?${missing.map((id) => `id=${encodeURIComponent(id)}`).join('&')}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return;
    const list = await res.json();
    (Array.isArray(list) ? list : []).forEach((p) => { if (p?.id != null) store.set(String(p.id), p); });
  } catch (_) {}
};
const withTimeout = (promise, ms) => Promise.race([promise, new Promise((r) => setTimeout(r, ms))]);

const alerts = async (userId) => {
  if (cache.user !== userId) cache = { at: 0, list: [], user: userId };
  if (Date.now() - cache.at > 30000) {
    try { cache = { at: Date.now(), list: await loadAlerts(), user: userId }; } catch (_) { cache.at = Date.now(); }
  }
  return cache.list;
};

export const refreshAlertCache = () => { cache.at = 0; };

// The alerts page already loaded the rules: reuse them, no second request.
export const seedAlertCache = (userId, list) => { cache = { at: Date.now(), list: list || [], user: userId }; };
// Load the rules ahead of time, so the first event is handled with no wait.
export const warmAlerts = (userId) => { alerts(userId).catch(() => {}); };

export const resetAlertState = () => {
  cache = { at: 0, list: [], user: null };
  overState = {};
  writeOver();
  lastPoll = Date.now();
  seen.clear();
  resetTriggerState();
};

export const markEventsSeen = (events = []) => events.forEach((e) => e?.id && seen.add(e.id));

const lookup = (ctx, deviceId, geofenceId) => ({
  device: ctx.device?.(deviceId) || window.__TL_OBJECTS_BY_ID__?.get(String(deviceId)),
  zone: ctx.geofence?.(geofenceId) || (window.__TL_GEOFENCES__ || []).find?.((g) => g.id === geofenceId),
  pos: ctx.position?.(deviceId),
});

export const handleServerEvents = async (events = [], userId = null, ctx = {}) => {
  const list = await alerts(userId);
  if (!list.length) return;
  // Mark as seen right away (before any await) so the store and the poll never handle one event twice.
  const fresh = events.filter((ev) => ev?.id && !seen.has(ev.id));
  if (!fresh.length) return;
  fresh.forEach((ev) => seen.add(ev.id));

  // ONE batched request for every position (was one sequential request per event). Max 1.5 s wait.
  await withTimeout(fetchPositions(fresh.map((ev) => ev.positionId)), 1500);
  const store = posStore();

  fresh.forEach((ev) => {
    for (const alert of list) {
      if (alert.type === 'Overspeed') continue;
      if (!alert.serverTypes?.includes(ev.type)) continue;
      if (alert.deviceIds.length && !alert.deviceIds.includes(ev.deviceId)) continue;
      if (alert.geofenceIds.length && ev.type?.startsWith('geofence') && !alert.geofenceIds.includes(ev.geofenceId)) continue;
      if (ev.type === 'alarm' && ALARM_MAP[alert.type] && ev.attributes?.alarm !== ALARM_MAP[alert.type]) continue;
      const found = lookup(ctx, ev.deviceId, ev.geofenceId);
    if (!found.device) continue; // ACCOUNT ISOLATION: not this account's device
      const { device, zone } = found;
      const pos = (ev.positionId && store.get(String(ev.positionId))) || found.pos;
      triggerAlert(alert, {
        deviceId: ev.deviceId,
        deviceName: device?.name || `Device ${ev.deviceId}`,
        geofence: zone?.name || '',
        address: pos?.address || '',
        driverUniqueId: ev.attributes?.driverUniqueId || pos?.attributes?.driverUniqueId || '',
        geofenceIds: pos?.geofenceIds || (ev.geofenceId ? [ev.geofenceId] : []),
        latitude: pos?.latitude,
        longitude: pos?.longitude,
        course: pos?.course,
        speed: toKph(ev.attributes?.speed ?? pos?.speed),
        serverType: ev.type,
        alarm: ev.attributes?.alarm || '',
        altitude: pos?.altitude,
        positionId: ev.positionId,
        eventTime: ev.eventTime,
        time: ev.eventTime ? new Date(ev.eventTime).toLocaleString() : undefined,
      });
    }
  });
};

export const evaluatePositions = async (positions = [], userId = null, ctx = {}) => {
  if (userId == null || !positions.length) return;
  const rules = (await alerts(userId)).filter((a) => a.type === 'Overspeed' && Number(a.speed) > 0);
  if (!rules.length) return;
  const now = Date.now();
  let dirty = false;
  for (const alert of rules) {
    const limit = Number(alert.speed);
    for (const pos of positions) {
      if (!pos || pos.deviceId == null) continue;
      if (alert.deviceIds.length && !alert.deviceIds.includes(pos.deviceId)) continue;
      const fixTime = new Date(pos.fixTime || pos.deviceTime || 0).getTime();
      if (!fixTime || now - fixTime > STALE_MS) continue;
      const kph = toKph(pos.speed);
      if (kph === undefined) continue;
      const key = `${userId}|${alert.alertGroupId}|${limit}|${pos.deviceId}`;
      const over = kph > limit;
      if (over === (overState[key] === true)) continue;
      overState[key] = over;
      dirty = true;
      if (!over) continue;
      const { device, zone } = lookup(ctx, pos.deviceId, undefined);
      triggerAlert(alert, {
        deviceId: pos.deviceId,
        deviceName: device?.name || `Device ${pos.deviceId}`,
        geofence: zone?.name || '',
        address: pos.address || '',
        driverUniqueId: pos.attributes?.driverUniqueId || '',
        geofenceIds: pos.geofenceIds || [],
        latitude: pos.latitude,
        longitude: pos.longitude,
        course: pos.course,
        speed: kph,
        serverType: 'deviceOverspeed',
        altitude: pos.altitude,
        time: new Date(fixTime).toLocaleString(),
      });
    }
  }
  if (dirty) writeOver();
};

let polling = false;
export const pollServerEvents = async (userId = null, ctx = {}) => {
  if (userId == null || polling) return;
  polling = true;
  try {
    await pollOnce(userId, ctx);
  } finally {
    polling = false;
  }
};

const pollOnce = async (userId, ctx) => {
  const list = await alerts(userId);
  if (!list.some((a) => a.type !== 'Overspeed')) {
    lastPoll = Date.now();
    return;
  }
  const to = Date.now();
  const params = new URLSearchParams({
    from: new Date(lastPoll - POLL_OVERLAP_MS).toISOString(),
    to: new Date(to).toISOString(),
  });
  try {
    const res = await fetch(`/api/reports/events?${params}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return;
    lastPoll = to;
    const events = await res.json();
    if (Array.isArray(events) && events.length) {
      events.sort((a, b) => new Date(a.eventTime) - new Date(b.eventTime));
      await handleServerEvents(events, userId, ctx);
    }
  } catch (_) {}
};

export default handleServerEvents;
