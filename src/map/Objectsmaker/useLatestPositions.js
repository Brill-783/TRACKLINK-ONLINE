import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import * as store from '../../store';

import {
  getPositionTimestamp,
  isValidCoordinate,
  normalizeDeviceId,
} from './mapPositionUtils';

import { useLivePositions } from '../../pages/objects/LiveUnits';
import { getDeviceName } from '../../pages/objects/deviceName';

const EMPTY_LIST = [];

const getPositionList = (value) => {
  if (!value) return EMPTY_LIST;
  if (Array.isArray(value)) return value;
  if (typeof value === 'object') return Object.values(value);
  return EMPTY_LIST;
};

const getDeviceList = (devices) => {
  if (!devices) return EMPTY_LIST;
  if (Array.isArray(devices)) return devices;
  if (Array.isArray(devices.items)) return devices.items;
  if (devices.items && typeof devices.items === 'object') return Object.values(devices.items);
  if (devices.entities && typeof devices.entities === 'object') return Object.values(devices.entities);
  return Object.values(devices);
};

const sizeOf = (source) => {
  if (!source) return 0;
  if (Array.isArray(source)) return source.length;
  if (typeof source === 'object') {
    let n = 0;
    // eslint-disable-next-line no-restricted-syntax
    for (const key in source) {
      if (Object.prototype.hasOwnProperty.call(source, key)) n += 1;
    }
    return n;
  }
  return 0;
};

// The fullest devices collection in the store. Devices can live in state.devices.items
// or in state.session.devices; a slice that only holds one or two devices must never win.
export const pickStoreDevices = (state) => {
  const sources = [
    state.devices?.items,
    state.session?.devices,
    Array.isArray(state.devices) ? state.devices : undefined,
  ];
  let best = null;
  let bestSize = 0;
  for (let i = 0; i < sources.length; i += 1) {
    const size = sizeOf(sources[i]);
    if (size > bestSize) {
      best = sources[i];
      bestSize = size;
    }
  }
  return best;
};

// One request at a time for the whole app, used when the store is missing devices.
let fallbackRequest = null;
const loadFallbackDevices = () => {
  if (!fallbackRequest) {
    fallbackRequest = fetch('/api/devices', {
      credentials: 'include',
      cache: 'no-store',
      __untracked: true,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((list) => (Array.isArray(list) && list.length ? list : null))
      .catch(() => null)
      .finally(() => {
        fallbackRequest = null;
      });
  }
  return fallbackRequest;
};

export default function useLatestPositions(positions = EMPTY_LIST) {
  const storeDevices = useSelector(pickStoreDevices);
  const storeHasDevices = storeDevices != null;

  const dispatch = useDispatch();
  const [fetchedDevices, setFetchedDevices] = useState(null);
  const shared = useLivePositions();

  const devicesMap = useMemo(() => {
    const list = getDeviceList(storeHasDevices ? storeDevices : fetchedDevices);
    const byId = new Map();

    list.forEach((device) => {
      if (!device || device.id == null) return;
      const id = normalizeDeviceId(device.id);
      if (id == null) return;
      byId.set(id, device);
      byId.set(String(id), device);
    });

    return byId;
  }, [storeDevices, storeHasDevices, fetchedDevices]);

  // True when a position has arrived for a unit whose details are not here yet.
  const missing = useMemo(
    () =>
      [...getPositionList(shared), ...getPositionList(positions)].some(
        (p) => p?.deviceId != null && !devicesMap.has(String(normalizeDeviceId(p.deviceId))),
      ),
    [shared, positions, devicesMap],
  );

  const needsDevices = !storeHasDevices || missing;
  useEffect(() => {
    if (!needsDevices) return undefined;
    let alive = true;
    let tries = 0;
    let timer;
    const run = async () => {
      const list = await loadFallbackDevices();
      if (!alive) return;
      if (list) {
        setFetchedDevices(list);
        // Give the same names to the object list.
        if (store.devicesActions?.refresh) dispatch(store.devicesActions.refresh(list));
      } else if (++tries < 5) {
        timer = setTimeout(run, 2000);
      }
    };
    run();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [needsDevices, dispatch]);

  const cacheRef = useRef(new Map());
  const lastRef = useRef(EMPTY_LIST);

  return useMemo(() => {
    const sharedList = getPositionList(shared);
    const storeList = getPositionList(positions);
    const winners = new Map();

    const consider = (position) => {
      if (!position || position.deviceId == null) return;

      const deviceId = normalizeDeviceId(position.deviceId);
      if (deviceId == null) return;

      if (!isValidCoordinate(Number(position.latitude), Number(position.longitude))) return;

      const timestamp = getPositionTimestamp(position);
      const existing = winners.get(deviceId);

      if (existing) {
        if (existing.timestamp > 0 && timestamp > 0 && existing.timestamp > timestamp) return;
        if (existing.timestamp > 0 && timestamp === 0) return;
      }

      winners.set(deviceId, {
        position,
        timestamp,
        previous: position.previousPosition || existing?.previous || null,
      });
    };

    for (let i = 0; i < sharedList.length; i += 1) consider(sharedList[i]);
    for (let i = 0; i < storeList.length; i += 1) consider(storeList[i]);

    const prevCache = cacheRef.current;
    const nextCache = new Map();
    const out = [];

    winners.forEach((winner, deviceId) => {
      const matched = devicesMap.get(deviceId) || devicesMap.get(String(deviceId)) || null;
      // No details yet: draw nothing, so a unit never appears without its real name.
      if (!matched) return;
      const old = prevCache.get(deviceId);

      let item;
      if (
        old &&
        old.src === winner.position &&
        old.device === matched &&
        old.previous === winner.previous &&
        old.timestamp === winner.timestamp
      ) {
        // Nothing changed for this device: keep the very same object.
        item = old.item;
      } else {
        const name = getDeviceName(matched, winner.position);
        item = {
          ...winner.position,
          deviceName: name,
          previousPosition: winner.previous,
          latitude: Number(winner.position.latitude),
          longitude: Number(winner.position.longitude),
          deviceId,
          rawDevice: { ...matched, name },
          timestamp: winner.timestamp,
        };
      }

      nextCache.set(deviceId, {
        src: winner.position,
        device: matched,
        previous: winner.previous,
        timestamp: winner.timestamp,
        item,
      });
      out.push(item);
    });

    cacheRef.current = nextCache;

    // Same devices, same objects: return the same array so everything below skips work.
    const last = lastRef.current;
    if (last.length === out.length && out.every((item, i) => item === last[i])) {
      return last;
    }
    lastRef.current = out;
    return out;
  }, [positions, shared, devicesMap]);
}