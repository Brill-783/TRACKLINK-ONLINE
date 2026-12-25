const JSON_HEADERS = { 'Content-Type': 'application/json' };

const TYPE_MAP = {
  Overspeed: ['deviceOverspeed'],
  'Stop duration': ['deviceStopped'],
  'Offline duration': ['deviceOffline'],
  'Move duration': ['deviceMoving'],
  'Ignition duration': ['ignitionOn'],
  'Idle duration': ['deviceStopped'],
  'Ignition ON/OFF': ['ignitionOn', 'ignitionOff'],
  'Start of movement': ['deviceMoving'],
  'Geofence In': ['geofenceEnter'],
  'Geofence Out': ['geofenceExit'],
  'Geofence In/Out': ['geofenceEnter', 'geofenceExit'],
  'Device offline': ['deviceOffline'],
  'Low battery': ['alarm'],
  'Fuel (Fill/Theft)': ['alarm'],
  SOS: ['alarm'],
};

const serverTypes = (data) => {
  if (data.type?.startsWith('Geofence') && data.zone === 'in') return ['geofenceEnter'];
  if (data.type?.startsWith('Geofence') && data.zone === 'out') return ['geofenceExit'];
  return TYPE_MAP[data.type] || ['alarm'];
};

const request = async (url, options) => {
  const res = await fetch(url, { credentials: 'include', ...options });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text.split('\n')[0] || `Request failed (${res.status})`);
  }
  const body = await res.text();
  return body ? JSON.parse(body) : null;
};

const link = (method, body) =>
  request('/api/permissions', { method, headers: JSON_HEADERS, body: JSON.stringify(body) });

const syncLinks = async (key, notificationId, before, after) => {
  const prev = new Set((before || []).map(Number));
  const next = new Set((after || []).map(Number));
  const calls = [];
  next.forEach((id) => { if (!prev.has(id)) calls.push(link('POST', { [key]: id, notificationId })); });
  prev.forEach((id) => { if (!next.has(id)) calls.push(link('DELETE', { [key]: id, notificationId })); });
  await Promise.all(calls);
};

const csv = (list) => (list || []).join(',');
const parseIds = (text) => String(text || '').split(',').map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0);
const emailList = (text) => String(text || '').split(/[;,]/).map((v) => v.trim()).filter(Boolean);
const newGroupId = () => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const groupAlertRecords = (records = []) => {
  const groups = new Map();
  records.forEach((r) => {
    if (!r?.attributes || r.attributes.alertName === undefined) return;
    const key = r.attributes.alertGroupId || `n${r.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  });
  return [...groups.entries()].map(([key, recs]) => {
    const a = recs[0].attributes;
    const notificators = String(recs[0].notificators || '');
    return {
      id: recs[0].id,
      notificationIds: recs.map((r) => r.id),
      alertGroupId: key,
      name: a.alertName,
      alertTitle: a.alertName,
      type: a.alertType,
      speed: Number(a.speedLimit) || 80,
      zone: a.zone || '',
      deviceIds: parseIds(a.deviceIds),
      geofenceIds: parseIds(a.geofenceIds),
      notificationColor: a.notificationColor || null,
      ignoreRepeatMinutes: a.ignoreRepeatMinutes || '',
      sound: a.sound || '',
      popupSeconds: a.popupSeconds === undefined ? '10 s' : a.popupSeconds,
      notify: { push: notificators.includes('firebase'), email: !!a.email, sms: false },
      email: a.email || '',
      emails: emailList(a.email),
      emailTemplateId: 'event',
      serverTypes: recs.map((r) => r.type),
      active: true,
    };
  });
};

export const loadAlerts = async () => groupAlertRecords((await request('/api/notifications')) || []);

export const deleteAlert = async (alert) => {
  const list = alert.notificationIds || [alert.id];
  await Promise.all(list.map((id) => request(`/api/notifications/${id}`, { method: 'DELETE' })));
};

export const saveAlert = async (data, previous) => {
  if (data?._persisted) return data;
  const title = data.name || data.type || 'Alert';
  const types = serverTypes(data);
  const prevIds = previous?.notificationIds || (previous?.id ? [previous.id] : []);
  const notificators = ['web'];
  if (data.notify?.push) notificators.push('firebase');
  const attributes = {
    alertName: title,
    alertType: data.type || '',
    speedLimit: data.type === 'Overspeed' ? String(data.speed || '') : '',
    zone: data.zone || '',
    notificationColor: data.notificationColor || '',
    ignoreRepeatMinutes: String(data.ignoreRepeatMinutes || ''),
    sound: data.sound || '',
    popupSeconds: String(data.popupSeconds || ''),
    email: data.email || '',
    emailTemplateId: 'event',
    alertGroupId: previous?.alertGroupId || newGroupId(),
    deviceIds: csv(data.deviceIds),
    geofenceIds: csv(data.geofenceIds),
  };
  const ids = [];
  for (let i = 0; i < types.length; i += 1) {
    const body = {
      ...(prevIds[i] ? { id: prevIds[i] } : {}),
      type: types[i],
      description: title,
      always: !data.deviceIds?.length,
      notificators: notificators.join(','),
      attributes,
    };
    const saved = prevIds[i]
      ? await request(`/api/notifications/${prevIds[i]}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(body) })
      : await request('/api/notifications', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
    const id = saved?.id ?? prevIds[i];
    ids.push(id);
    await syncLinks('deviceId', id, previous?.deviceIds || [], data.deviceIds || []);
    try { await syncLinks('geofenceId', id, previous?.geofenceIds || [], data.geofenceIds || []); } catch (_) {}
  }
  for (const stale of prevIds.slice(types.length)) {
    await request(`/api/notifications/${stale}`, { method: 'DELETE' }).catch(() => {});
  }
  return { ...data, id: ids[0], notificationIds: ids, alertGroupId: attributes.alertGroupId, serverTypes: types, name: title, alertTitle: title, _persisted: true };
};

export const loadAlertLog = async () => {
  const list = await request('/api/alert-log');
  return Array.isArray(list) ? list : [];
};

export const saveAlertLog = async (entry) =>
  request('/api/alert-log', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(entry) });

export const deleteAlertLog = async (id) =>
  request(`/api/alert-log/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const clearAlertLog = async () =>
  request('/api/alert-log', { method: 'DELETE' });

export default saveAlert;