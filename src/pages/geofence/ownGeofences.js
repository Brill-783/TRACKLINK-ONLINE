import { useMemo } from 'react';
import { useSelector, shallowEqual } from 'react-redux';

export const GEOFENCE_EVENT_TYPES = ['geofenceEnter', 'geofenceExit'];

export const effectiveUserId = (user) => {
  const impersonated = user?.attributes?.impersonatedUserId || user?.impersonatedUserId;
  return impersonated ? Number(impersonated) : user?.id;
};

export const isOwnGeofence = (geofence, userId) => {
  if (!geofence) return false;
  const owner = geofence.attributes?.ownerUserId;
  if (owner == null || owner === '') return true;
  return userId != null && Number(owner) === Number(userId);
};

export const withOwner = (attributes, userId) => {
  const attrs = { ...(attributes || {}) };
  if ((attrs.ownerUserId == null || attrs.ownerUserId === '') && userId != null) {
    attrs.ownerUserId = Number(userId);
  }
  return attrs;
};

export const isGeofenceEvent = (event) => GEOFENCE_EVENT_TYPES.includes(event?.type);

export const isEventForOwnGeofence = (event, ownIds) => {
  if (!event) return false;
  if (!isGeofenceEvent(event)) return true;
  if (!event.geofenceId || !ownIds) return false;
  return ownIds.has(String(event.geofenceId));
};

export const useOwnGeofences = () => {
  const user = useSelector((state) => state.session?.user, shallowEqual);
  const items = useSelector((state) => state.geofences?.items, shallowEqual);
  const userId = effectiveUserId(user);

  return useMemo(() => {
    const list = (Array.isArray(items) ? items : Object.values(items || {}))
      .filter(Boolean)
      .filter((geofence) => isOwnGeofence(geofence, userId));
    const ids = new Set(list.map((geofence) => String(geofence.id)));
    return { geofences: list, ids, userId };
  }, [items, userId]);
};
