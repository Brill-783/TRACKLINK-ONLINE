import fetchOrThrow from './api';
import { effectiveUserId } from './ownGeofences';

export { effectiveUserId };

const json = { 'Content-Type': 'application/json', Accept: 'application/json' };

const linkedCache = new Map();
let permissionsReadable = true;

export const getCachedLinkedIds = (geofenceId) => linkedCache.get(String(geofenceId)) || null;

export const resolveUnitIds = (selectedIds, devicesById) => {
  const chosen = (selectedIds || []).filter((id) => id != null);
  if (chosen.length) return [...new Set(chosen.map(Number))];
  return Object.values(devicesById || {})
    .map((device) => Number(device?.id))
    .filter(Number.isFinite);
};

const allDeviceIds = (devicesById) =>
  Object.values(devicesById || {})
    .map((device) => Number(device?.id))
    .filter(Number.isFinite);

export const fetchLinkedDeviceIds = async (geofenceId, devicesById) => {
  if (permissionsReadable) {
    try {
      const response = await fetchOrThrow(`/api/permissions?geofenceId=${geofenceId}`);
      const links = await response.json();
      if (Array.isArray(links)) {
        const ids = links.map((l) => Number(l.deviceId)).filter(Number.isFinite);
        linkedCache.set(String(geofenceId), ids);
        return ids;
      }
    } catch (error) {
      permissionsReadable = false;
    }
  }

  const linked = await Promise.all(
    allDeviceIds(devicesById).map(async (deviceId) => {
      try {
        const response = await fetchOrThrow(`/api/geofences?deviceId=${deviceId}`);
        const list = await response.json();
        const has = Array.isArray(list) && list.some((g) => Number(g.id) === Number(geofenceId));
        return has ? deviceId : null;
      } catch (error) {
        return null;
      }
    })
  );
  const ids = linked.filter((id) => id != null);
  linkedCache.set(String(geofenceId), ids);
  return ids;
};

export const syncGeofenceDevices = async (geofenceId, unitIds, devicesById, { isNew = false } = {}) => {
  const wanted = new Set((unitIds || []).map(Number));

  let current = new Set();
  if (!isNew) {
    try {
      current = new Set(await fetchLinkedDeviceIds(geofenceId, devicesById));
    } catch (error) {
    }
  }

  const toAdd = [...wanted].filter((id) => !current.has(id));
  const toRemove = [...current].filter((id) => !wanted.has(id));

  let failed = 0;
  const onFail = () => { failed += 1; };

  await Promise.all([
    ...toAdd.map((deviceId) =>
      fetchOrThrow('/api/permissions', {
        method: 'POST',
        headers: json,
        body: JSON.stringify({ deviceId, geofenceId })
      }).catch(onFail)
    ),
    ...toRemove.map((deviceId) =>
      fetchOrThrow('/api/permissions', {
        method: 'DELETE',
        headers: json,
        body: JSON.stringify({ deviceId, geofenceId })
      }).catch(onFail)
    )
  ]);

  if (failed) {
    linkedCache.delete(String(geofenceId));
    throw new Error('Some devices could not be linked. Please edit the geofence and save it again.');
  }
  linkedCache.set(String(geofenceId), [...wanted]);
};

const DEFAULT_RULES = [
  { type: 'geofenceEnter', name: 'Geofence Entry', color: '#10b981', mode: 'in' },
  { type: 'geofenceExit', name: 'Geofence Exit', color: '#f59e0b', mode: 'out' }
];

export const ensureGeofenceAlertRules = async (user, geofenceId, unitIds = []) => {
  const ownerId = effectiveUserId(user);
  if (ownerId == null) return;
  const userEmail = String(user?.email || '').trim();

  let existing = [];
  try {
    const response = await fetchOrThrow('/api/notifications');
    const list = await response.json();
    existing = (Array.isArray(list) ? list : []).filter((n) => {
      const owner = n?.attributes?.ownerUserId;
      return !owner || Number(owner) === Number(ownerId);
    });
  } catch (error) {
    return;
  }

  const numericUnitIds = (unitIds || []).map(Number).filter(Number.isFinite);

  for (const def of DEFAULT_RULES) {
    const rules = existing.filter((n) => n.type === def.type);

    if (rules.length === 0) {
      await fetchOrThrow('/api/notifications', {
        method: 'POST',
        headers: json,
        body: JSON.stringify({
          type: def.type,
          always: numericUnitIds.length === 0,
          notificators: userEmail ? 'web,mail' : 'web',
          attributes: {
            ruleName: def.name,
            sound: 'chime',
            color: def.color,
            emails: [],
            phones: [],
            geofenceMode: def.mode,
            selectedGeofences: geofenceId != null ? [geofenceId] : [],
            selectedUnits: numericUnitIds,
            ownerUserId: Number(ownerId),
            ...(userEmail
              ? { email: userEmail, notifyEmail: userEmail, emailRecipients: [userEmail] }
              : {})
          }
        })
      }).catch(() => null);
      continue;
    }

    if (geofenceId != null || numericUnitIds.length > 0) {
      for (const rule of rules) {
        let updated = false;
        const attrs = { ...(rule.attributes || {}) };
        let notificators = rule.notificators;

        if (userEmail) {
          const channels = String(rule.notificators || '').split(/[ ,]+/).filter(Boolean);
          if (!channels.includes('mail')) {
            if (!channels.length) channels.push('web');
            channels.push('mail');
            notificators = channels.join(',');
            updated = true;
          }
          if (!attrs.email && !attrs.notifyEmail) {
            attrs.email = userEmail;
            attrs.notifyEmail = userEmail;
            attrs.emailRecipients = [userEmail];
            updated = true;
          }
        }

        const geoList = attrs.selectedGeofences;
        if (geofenceId != null && Array.isArray(geoList) && geoList.length > 0) {
          if (!geoList.some((id) => Number(id) === Number(geofenceId))) {
            attrs.selectedGeofences = [...geoList, geofenceId];
            updated = true;
          }
        }

        const unitList = attrs.selectedUnits;
        if (numericUnitIds.length > 0 && Array.isArray(unitList) && unitList.length > 0) {
          const newUnits = [...unitList];
          let unitAdded = false;
          numericUnitIds.forEach((uid) => {
            if (!newUnits.some((id) => Number(id) === Number(uid))) {
              newUnits.push(uid);
              unitAdded = true;
            }
          });
          if (unitAdded) {
            attrs.selectedUnits = newUnits;
            updated = true;
          }
        }

        if (updated) {
          await fetchOrThrow(`/api/notifications/${rule.id}`, {
            method: 'PUT',
            headers: json,
            body: JSON.stringify({
              ...rule,
              notificators,
              attributes: attrs
            })
          }).catch(() => null);
        }
      }
    }
  }

  window.dispatchEvent(new CustomEvent('tracklink:rulesChanged'));
};
