import sendAlertEventEmail, { MAIL_ERROR_MESSAGE, parseRecipients, resolveAddressName } from './alertEmail';
import {
  saveAlertLog,
  deleteAlertLog as deleteAlertLogBackend,
  clearAlertLog as clearAlertLogBackend,
} from './alertsApi';
import { savedAlertTitle } from './AlertTitles';

export const ALERT_TRIGGER_EVENT = 'tracklink:alert-triggered';
export const ALERT_EMAIL_FAILED_EVENT = 'tracklink:alert-email-failed';

const emailFailed = () =>
  window.dispatchEvent(new CustomEvent(ALERT_EMAIL_FAILED_EVENT, { detail: { message: MAIL_ERROR_MESSAGE } }));

const lastFired = new Map();
const log = [];

export const getAlertLog = () => log;

export const removeAlertLog = (id) => {
  const i = log.findIndex((e) => String(e.id) === String(id));
  if (i >= 0) log.splice(i, 1);
  deleteAlertLogBackend?.(id).catch(() => {});
};

export const clearAlertLog = () => {
  log.length = 0;
  clearAlertLogBackend?.().catch(() => {});
};

export const resetTriggerState = () => {
  log.length = 0;
  lastFired.clear();
};

const splitEmails = (value) =>
  String(value || '').split(/[;,]/).map((s) => s.trim()).filter(Boolean);

const getJson = async (url) => {
  try {
    const res = await fetch(url, { credentials: 'include', headers: { Accept: 'application/json' } });
    return res.ok ? await res.json() : null;
  } catch (_) { return null; }
};

let cache = { at: 0, devices: null, drivers: null, geofences: null };
let refreshing = null;
const fetchLists = async () => {
  const [devices, drivers, geofences] = await Promise.all([
    getJson('/api/devices'), getJson('/api/drivers'), getJson('/api/geofences'),
  ]);
  cache = {
    at: Date.now(),
    devices: Array.isArray(devices) ? devices : cache.devices || [],
    drivers: Array.isArray(drivers) ? drivers : cache.drivers || [],
    geofences: Array.isArray(geofences) ? geofences : cache.geofences || [],
  };
  return cache;
};
// Stale-while-revalidate: an old copy is returned at once and refreshed in the background,
// so an alert is never held back waiting for these lists.
const loadLists = async () => {
  if (cache.devices) {
    if (Date.now() - cache.at >= 60000 && !refreshing) {
      refreshing = fetchLists().catch(() => {}).finally(() => { refreshing = null; });
    }
    return cache;
  }
  return fetchLists();
};
export const warmAlertLists = () => { loadLists().catch(() => {}); };

const resolveDeviceName = async (deviceId, current) => {
  if (current && !/^Device\s+\d+$/i.test(String(current).trim())) return current;
  if (deviceId == null) return current || '';
  const fromObjects = window.__TL_OBJECTS_BY_ID__?.get(String(deviceId))?.name;
  if (fromObjects) return fromObjects;
  const { devices } = await loadLists();
  return devices.find((d) => String(d.id) === String(deviceId))?.name || current || `Device ${deviceId}`;
};

// Real driver: first the driver reported by the unit (driverUniqueId),
// otherwise the driver assigned to this object.
const resolveDriver = async (event) => {
  if (event.driver) return event.driver;
  const { drivers } = await loadLists();
  if (!drivers.length) return '';
  const uniqueId = event.driverUniqueId || event.attributes?.driverUniqueId;
  if (uniqueId) {
    const byUnique = drivers.find((d) => String(d.uniqueId) === String(uniqueId));
    if (byUnique) return byUnique.name || '';
  }
  if (event.deviceId == null) return '';
  const permissions = await getJson(`/api/permissions?deviceId=${encodeURIComponent(event.deviceId)}`);
  const driverId = (Array.isArray(permissions) ? permissions : [])
    .find((p) => p.driverId != null && String(p.deviceId) === String(event.deviceId))?.driverId;
  if (driverId == null) return '';
  return drivers.find((d) => String(d.id) === String(driverId))?.name || '';
};

// Real geofence: the zone from the event, otherwise the zone(s) the unit is inside now.
const resolveGeofence = async (event) => {
  if (event.geofence || event.geofenceName) return event.geofence || event.geofenceName;
  const ids = event.geofenceIds?.length ? event.geofenceIds
    : event.geofenceId != null ? [event.geofenceId] : [];
  if (!ids.length) return '';
  const known = window.__TL_GEOFENCES__ || [];
  const { geofences } = known.length ? { geofences: known } : await loadLists();
  return ids
    .map((id) => geofences.find((g) => String(g.id) === String(id))?.name)
    .filter(Boolean)
    .join(', ');
};

export const triggerAlert = async (alert, event = {}) => {
  if (!alert) return;
  const title = savedAlertTitle(alert.name || alert.alertTitle, alert.type, event.serverType || event.type, event.alarm);

  const minutes = Number(alert.ignoreRepeatMinutes) || 0;
  const key = `${alert.alertGroupId ?? alert.id ?? title}:${event.deviceId ?? event.deviceName ?? ''}`;
  const now = Date.now();
  if (minutes > 0 && now - (lastFired.get(key) || 0) < minutes * 60000) return;
  lastFired.set(key, now);

  const [deviceName, geofence] = await Promise.all([
    resolveDeviceName(event.deviceId, event.deviceName),
    resolveGeofence(event),
  ]);
  const time = event.time || new Date().toLocaleString();
  const eventType = title;

  const payload = {
    ...alert, ...event, deviceName, geofence, geofenceName: geofence,
    name: title, alertTitle: title, event: eventType, time,
  };

  const entry = {
    id: `live-${now}-${Math.random().toString(36).slice(2, 8)}`,
    type: title,
    event: eventType,
    deviceId: event.deviceId ?? null,
    deviceName, geofence,
    eventTime: event.eventTime || new Date().toISOString(),
    // Needed so clicking this row can open the form on the map straight away.
    latitude: event.latitude ?? null,
    longitude: event.longitude ?? null,
    altitude: event.altitude ?? null,
    address: event.address || '',
    positionId: event.positionId ?? null,
    attributes: { speed: event.speed ?? null },
  };

  log.unshift(entry);
  if (log.length > 200) log.length = 200;
  saveAlertLog?.(entry).catch(() => {});

  window.dispatchEvent(new CustomEvent(ALERT_TRIGGER_EVENT, { detail: payload }));

  const emails = parseRecipients(alert.emails?.length ? alert.emails : splitEmails(alert.email));
  if (emails.length) {
    try {
      // Slower lookups run here so the popup and history above are never delayed.
      const [driver, address] = await Promise.all([resolveDriver(event), resolveAddressName(event)]);
      const results = await sendAlertEventEmail({
        emails, name: title, alertTitle: title, event: eventType,
        deviceName, driver, geofence, address,
        latitude: event.latitude, longitude: event.longitude,
        course: event.course, heading: event.course, speed: event.speed, time, alertId: alert.id,
      });
      const failed = (results || []).filter((r) => !r.ok);
      if (failed.length) {
        console.warn('[alerts] email failed', failed);
        emailFailed();
      }
    } catch (err) {
      console.warn('[alerts] email failed', err);
      emailFailed();
    }
  }
};

export default triggerAlert;
