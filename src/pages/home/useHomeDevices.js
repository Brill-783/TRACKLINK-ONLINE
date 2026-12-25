import { useEffect, useMemo, useState } from 'react';
import { shallowEqual, useSelector } from 'react-redux';
import {
  DISTANCE_STORAGE_KEY,
  OFFLINE_AFTER_MS,
  STATUS_COLORS,
} from './homeStyles';
import { fetchGoogleAddress } from '../../map/address/googleAddress';

export const readAccountStorage = (key) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const writeAccountStorage = (key, value) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {}
};

export const getLocalDayKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getYesterdayDayKey = (date = new Date()) => {
  const previous = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - 1,
  );
  return getLocalDayKey(previous);
};

const readDistanceStore = () => {
  try {
    const raw = readAccountStorage(DISTANCE_STORAGE_KEY);
    if (!raw) {
      return {
        activeDate: getLocalDayKey(),
        yesterdayDate: getYesterdayDayKey(),
        days: {},
      };
    }
    const parsed = JSON.parse(raw);
    return {
      activeDate: parsed?.activeDate || getLocalDayKey(),
      yesterdayDate: parsed?.yesterdayDate || getYesterdayDayKey(),
      days:
        parsed?.days && typeof parsed.days === 'object'
          ? parsed.days
          : {},
    };
  } catch {
    return {
      activeDate: getLocalDayKey(),
      yesterdayDate: getYesterdayDayKey(),
      days: {},
    };
  }
};

const writeDistanceStore = (store) => {
  try {
    writeAccountStorage(DISTANCE_STORAGE_KEY, JSON.stringify(store));
  } catch {}
};

export const getLastSeenAge = (device, position) => {
  let latest = null;
  [
    position?.serverTime,
    position?.deviceTime,
    position?.fixTime,
    device?.lastUpdate,
  ].forEach((value) => {
    if (!value) return;
    const time = new Date(value).getTime();
    if (Number.isFinite(time) && (latest === null || time > latest)) {
      latest = time;
    }
  });
  return latest === null ? null : Math.max(0, Date.now() - latest);
};

const getIsIgnitionOn = (position, speedKmh = 0) => {
  const attr = position?.attributes || {};
  const explicitIgnition =
    attr.ignition === true ||
    attr.acc === true ||
    attr.engine === true ||
    attr.status?.ignition === true ||
    Number(attr.io239) === 1 ||
    Number(attr.io21) === 1 ||
    Number(attr.input1) === 1 ||
    Number(attr.power) > 13.2;

  if (explicitIgnition) return true;
  if (speedKmh > 5) return true;
  return false;
};

const checkIsExpired = (device) => {
  if (device?.disabled === true || device?.status === 'expired') {
    return true;
  }
  if (device?.expirationTime) {
    const expTime = new Date(device.expirationTime).getTime();
    if (Number.isFinite(expTime) && expTime < Date.now()) {
      return true;
    }
  }
  return false;
};

export const getVehicleStatus = (device, position) => {
  if (checkIsExpired(device)) return 'Expired';

  const age = getLastSeenAge(device, position);
  if (age === null || age > OFFLINE_AFTER_MS) {
    return 'Offline';
  }

  if (!position) return 'Parked';

  const speedKnots = Number(position?.speed) || 0;
  const speedKmh = speedKnots * 1.852;
  const ignitionOn = getIsIgnitionOn(position, speedKmh);
  const attributes = position?.attributes || {};

  if (speedKmh > 3.5) return 'Moving';
  if (ignitionOn || speedKmh > 0.5) return 'Parked';

  if (
    attributes.ignition !== undefined ||
    attributes.acc !== undefined ||
    attributes.engine !== undefined
  ) {
    return 'Parked';
  }

  return 'Stopped';
};

export const getStatusConfig = (status) => {
  switch (status) {
    case 'Moving':
      return {
        connection: 'Online',
        title: 'Moving',
        ...STATUS_COLORS.moving,
      };
    case 'Parked':
    case 'Stopped':
      return {
        connection: 'Online',
        title: 'Parked',
        ...STATUS_COLORS.parked,
      };
    case 'Expired':
      return {
        connection: 'Expired',
        title: 'Expired',
        ...STATUS_COLORS.expired,
      };
    case 'Offline':
    default:
      return {
        connection: 'Offline',
        title: 'Offline',
        ...STATUS_COLORS.offline,
      };
  }
};

export const hasValidCoords = (position) => {
  const lat = Number(position?.latitude);
  const lng = Number(position?.longitude);
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
};

export const isCoordinateText = (value) => {
  const text = String(value || '').trim();
  const match = text.match(
    /^\(?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)?$/,
  );
  if (!match) return false;
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
};

export const getReadableAddress = (value) => {
  if (typeof value !== 'string') return '';
  const address = value.trim();
  if (!address || isCoordinateText(address)) return '';
  return address;
};

const fetchJson = async (url, signal) => {
  const response = await fetch(url, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  return response.json();
};

const fetchSummaryForRange = async (deviceIds, fromDate, toDate, signal) => {
  const params = new URLSearchParams();
  deviceIds.forEach((id) => params.append('deviceId', String(id)));
  params.set('from', fromDate.toISOString());
  params.set('to', toDate.toISOString());

  try {
    const rows = await fetchJson(
      `/api/reports/summary?${params.toString()}`,
      signal,
    );
    if (Array.isArray(rows)) return rows;
  } catch {}

  try {
    const trips = await fetchJson(
      `/api/reports/trips?${params.toString()}`,
      signal,
    );
    if (Array.isArray(trips)) {
      const sumByDevice = {};
      trips.forEach((trip) => {
        const id = trip?.deviceId;
        if (id === undefined || id === null) return;
        const d = Number(trip?.distance ?? 0);
        if (Number.isFinite(d) && d >= 0) {
          sumByDevice[id] = (sumByDevice[id] || 0) + d;
        }
      });
      return Object.entries(sumByDevice).map(([deviceId, distance]) => ({
        deviceId: Number.isNaN(Number(deviceId)) ? deviceId : Number(deviceId),
        distance,
      }));
    }
  } catch {}

  return [];
};

const fetchDailyReports = async (ids, signal) => {
  const now = new Date();
  const day = (offset, end) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset,
      ...(end ? [23, 59, 59, 999] : [0, 0, 0, 0]));
  const [yesterday, today] = await Promise.all(
    [-1, 0].map((o) => fetchSummaryForRange(ids, day(o), day(o, true), signal)),
  );
  const map = {};
  const add = (rows, field) =>
    rows.forEach((row) => {
      const id = row?.deviceId;
      if (id === undefined || id === null) return;
      const distance = Number(row?.distance ?? 0);
      if (!map[id]) map[id] = { today: 0, yesterday: 0 };
      map[id][field] += Number.isFinite(distance) && distance >= 0 ? distance : 0;
    });
  add(yesterday, 'yesterday');
  add(today, 'today');
  return map;
};

export const fetchRecentEvents = async (ids, signal) => {
  const params = new URLSearchParams({
    from: new Date(Date.now() - 86400000).toISOString(),
    to: new Date().toISOString(),
    type: 'allEvents',
  });
  ids.forEach((id) => params.append('deviceId', String(id)));
  const rows = await fetchJson(`/api/reports/events?${params}`, signal);
  return Array.isArray(rows) ? rows : [];
};

const byDevice = (list) =>
  Object.fromEntries((list || []).filter((p) => p?.deviceId != null).map((p) => [p.deviceId, p]));

// Kept in memory only, and only handed to the same signed-in user.
const cache = { userId: null, devices: null, positions: null, reports: null, events: null };
let coreRequest = null;
let extrasRequest = null;

export const getHomeCache = (userId) => (userId != null && cache.userId === userId ? cache : null);
export const whenHomeExtras = () => extrasRequest || Promise.resolve();

// Looks up addresses ahead of time, four at a time.
const warmAddresses = (positions) => {
  const queue = positions.filter(hasValidCoords);
  const next = async () => {
    const p = queue.shift();
    if (!p) return;
    await fetchGoogleAddress(p.latitude, p.longitude).catch(() => {});
    await next();
  };
  for (let i = 0; i < 4; i += 1) next();
};

export const prefetchHomeData = () => {
  if (coreRequest) return coreRequest;
  coreRequest = (async () => {
    const user = await fetchJson('/api/session');
    const [devices, positions] = await Promise.all([
      fetchJson('/api/devices'),
      fetchJson('/api/positions').catch(() => []),
    ]);
    Object.assign(cache, { userId: user.id, devices, positions: byDevice(positions), reports: null, events: null });
    warmAddresses(positions);
    const ids = devices.map((d) => d.id);
    if (ids.length) {
      extrasRequest = Promise.all([
        fetchDailyReports(ids).then((r) => { cache.reports = r; }),
        fetchRecentEvents(ids).then((e) => { cache.events = e; }),
      ]).catch(() => {});
    }
  })()
    .catch(() => {}) // not signed in yet: the page fetches when it opens
    .finally(() => { coreRequest = null; });
  return coreRequest;
};

// Starts as soon as the app loads this file, while the skeleton is still showing.
if (typeof window !== 'undefined') prefetchHomeData();

const useDailyReportDistances = (deviceIds, dayTick, userId) => {
  const [reportByDevice, setReportByDevice] = useState(() => getHomeCache(userId)?.reports || {});
  const deviceIdsKey = useMemo(() => deviceIds.map(String).join(','), [deviceIds]);

  useEffect(() => {
    if (!deviceIdsKey) return undefined;
    const controller = new AbortController();
    const apply = (map) => {
      if (controller.signal.aborted || !map) return;
      setReportByDevice(map);
    };
    const load = () =>
      fetchDailyReports(deviceIdsKey.split(','), controller.signal)
        .then((map) => {
          const saved = getHomeCache(userId);
          if (saved) saved.reports = map;
          apply(map);
        })
        .catch(() => {});

    // Use the background result if it is on its way, otherwise ask now.
    if (extrasRequest && getHomeCache(userId)) extrasRequest.then(() => apply(getHomeCache(userId)?.reports));
    else load();
    const interval = window.setInterval(load, 60 * 1000);

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [deviceIdsKey, dayTick, userId]);

  return reportByDevice;
};

export const useHomeDevices = () => {
  const storeDevicesMap =
    useSelector((state) => state.devices?.items, shallowEqual) || {};
  const storePositionsMap =
    useSelector((state) => state.positions?.items, shallowEqual) || {};
  const server = useSelector((state) => state.session?.server, shallowEqual);

  const userId = useSelector((state) => state.session?.user?.id);
  const [fetchedDevices, setFetchedDevices] = useState(() => getHomeCache(userId)?.devices || []);
  const [fetchedPositions, setFetchedPositions] = useState(() => getHomeCache(userId)?.positions || {});
  const [dayTick, setDayTick] = useState(() => getLocalDayKey());

  useEffect(() => {
    const interval = window.setInterval(() => {
      const currentDay = getLocalDayKey();
      setDayTick((prev) => (prev === currentDay ? prev : currentDay));
    }, 60000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const syncBackendData = async () => {
      try {
        const [devicesList, positionsList] = await Promise.all([
          fetchJson('/api/devices', controller.signal),
          fetchJson('/api/positions', controller.signal).catch(() => []),
        ]);

        if (controller.signal.aborted) return;

        if (Array.isArray(devicesList)) {
          setFetchedDevices(devicesList);
        }

        if (Array.isArray(positionsList)) {
          const posByDevice = {};
          positionsList.forEach((pos) => {
            if (pos?.deviceId !== undefined && pos?.deviceId !== null) {
              posByDevice[pos.deviceId] = pos;
            }
          });
          setFetchedPositions(posByDevice);
          const saved = getHomeCache(userId);
          if (saved) Object.assign(saved, { devices: devicesList, positions: posByDevice });
        }
      } catch {}
    };

    // Show the background result the moment it lands.
    prefetchHomeData().then(() => {
      const saved = getHomeCache(userId);
      if (controller.signal.aborted || !saved) return;
      setFetchedDevices(saved.devices);
      setFetchedPositions(saved.positions);
    });

    const interval = window.setInterval(syncBackendData, 30000);

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [userId]);

  const positionsMap = useMemo(() => {
    const merged = { ...fetchedPositions };
    Object.entries(storePositionsMap || {}).forEach(([devId, pos]) => {
      if (pos) {
        merged[devId] = {
          ...(merged[devId] || {}),
          ...pos,
        };
      }
    });
    return merged;
  }, [fetchedPositions, storePositionsMap]);

  const userDevices = useMemo(() => {
    const mergedById = new Map();

    fetchedDevices.forEach((device) => {
      if (device && device.id !== undefined && device.id !== null) {
        mergedById.set(String(device.id), device);
      }
    });

    Object.values(storeDevicesMap || {}).forEach((device) => {
      if (device && device.id !== undefined && device.id !== null) {
        const existing = mergedById.get(String(device.id)) || {};
        mergedById.set(String(device.id), { ...existing, ...device });
      }
    });

    return Array.from(mergedById.values()).sort((a, b) =>
      (a.name || '').localeCompare(b.name || ''),
    );
  }, [fetchedDevices, storeDevicesMap]);

  const deviceIds = useMemo(
    () =>
      userDevices
        .map((d) => d.id)
        .filter((id) => id !== undefined && id !== null),
    [userDevices],
  );

  const reportByDevice = useDailyReportDistances(deviceIds, dayTick, userId);

  const { todayMetersById, yesterdayMetersById } = useMemo(() => {
    const currentDayKey = dayTick;
    const prevDayKey = getYesterdayDayKey();
    const store = readDistanceStore();

    if (store.activeDate !== currentDayKey) {
      const archivedDay = store.activeDate;
      if (archivedDay && store.days[archivedDay]) {
        const archivedDevices = {};
        Object.entries(store.days[archivedDay]).forEach(([devId, entry]) => {
          const finalVal = Number(entry?.last ?? entry?.baseline ?? 0);
          archivedDevices[devId] = {
            baseline: finalVal,
            last: finalVal,
          };
        });
        store.days[archivedDay] = archivedDevices;
      }
      store.yesterdayDate = archivedDay || prevDayKey;
      store.activeDate = currentDayKey;
    }

    const todayMap = store.days[currentDayKey] || {};
    const yesterdayMap =
      store.days[store.yesterdayDate] || store.days[prevDayKey] || {};

    const nextTodayMap = { ...todayMap };
    const todayResult = {};
    const yesterdayResult = {};

    userDevices.forEach((device) => {
      const id = String(device.id);
      const pos = positionsMap[device.id];

      const rawOdometer = Number(
        pos?.attributes?.totalDistance ?? pos?.attributes?.distance ?? 0,
      );
      const safeOdometer =
        Number.isFinite(rawOdometer) && rawOdometer >= 0 ? rawOdometer : 0;

      let devEntry = nextTodayMap[id];

      if (!devEntry) {
        devEntry = {
          baseline: safeOdometer > 0 ? safeOdometer : 0,
          last: safeOdometer,
        };
        nextTodayMap[id] = devEntry;
      } else if (safeOdometer < Number(devEntry.last || 0)) {
        devEntry = {
          baseline: safeOdometer,
          last: safeOdometer,
        };
        nextTodayMap[id] = devEntry;
      } else if (Number(devEntry.last || 0) === 0 && safeOdometer > 0) {
        devEntry = {
          baseline: safeOdometer,
          last: safeOdometer,
        };
        nextTodayMap[id] = devEntry;
      } else {
        devEntry = {
          baseline: Number(devEntry.baseline || 0),
          last: safeOdometer,
        };
        nextTodayMap[id] = devEntry;
      }

      const deltaToday = Math.max(
        0,
        safeOdometer - Number(devEntry.baseline || 0),
      );
      if (deltaToday > 5000000) {
        devEntry = {
          baseline: safeOdometer,
          last: safeOdometer,
        };
        nextTodayMap[id] = devEntry;
        todayResult[device.id] = 0;
      } else {
        todayResult[device.id] = deltaToday;
      }

      if (yesterdayMap[id] !== undefined) {
        const yEntry = yesterdayMap[id];
        if (typeof yEntry === 'number') {
          yesterdayResult[device.id] = Math.max(0, yEntry);
        } else {
          const yLast = Number(yEntry?.last ?? yEntry?.baseline ?? 0);
          const yBase = Number(yEntry?.baseline ?? yLast);
          yesterdayResult[device.id] = Math.max(0, yLast - yBase);
        }
      } else {
        yesterdayResult[device.id] = null;
      }

      const reportEntry = reportByDevice[device.id];
      if (reportEntry) {
        const reportTodayMeters = Number(reportEntry.today || 0);
        const reportYesterdayMeters = Number(reportEntry.yesterday || 0);

        if (reportTodayMeters > 0) {
          todayResult[device.id] = reportTodayMeters;
        } else if (
          Number(pos?.attributes?.distance || 0) > 0 &&
          todayResult[device.id] === 0
        ) {
          todayResult[device.id] = Number(pos.attributes.distance || 0);
        }

        if (reportYesterdayMeters > 0) {
          yesterdayResult[device.id] = reportYesterdayMeters;
        } else if (yesterdayResult[device.id] === null) {
          yesterdayResult[device.id] = 0;
        }
      }
    });

    const prunedDays = {};
    if (store.yesterdayDate && store.days[store.yesterdayDate]) {
      prunedDays[store.yesterdayDate] = store.days[store.yesterdayDate];
    }
    prunedDays[currentDayKey] = nextTodayMap;

    writeDistanceStore({
      activeDate: currentDayKey,
      yesterdayDate: store.yesterdayDate || prevDayKey,
      days: prunedDays,
    });

    return {
      todayMetersById: todayResult,
      yesterdayMetersById: yesterdayResult,
    };
  }, [dayTick, userDevices, positionsMap, reportByDevice]);

  const statusById = useMemo(() => {
    const mapObj = {};
    userDevices.forEach((device) => {
      mapObj[device.id] = getVehicleStatus(device, positionsMap[device.id]);
    });
    return mapObj;
  }, [userDevices, positionsMap]);

  const fleet = useMemo(() => {
    const summary = {
      total: userDevices.length,
      moving: 0,
      parked: 0,
      expired: 0,
      offline: 0,
    };
    userDevices.forEach((device) => {
      const status = statusById[device.id];
      if (status === 'Moving') {
        summary.moving += 1;
      } else if (status === 'Parked' || status === 'Stopped') {
        summary.parked += 1;
      } else if (status === 'Expired') {
        summary.expired += 1;
      } else {
        summary.offline += 1;
      }
    });
    return summary;
  }, [userDevices, statusById]);

  const offlineUnits = useMemo(() => {
    const list = [];
    userDevices.forEach((device) => {
      if (statusById[device.id] !== 'Offline') return;
      list.push({
        id: device.id,
        name: device.name,
        age: getLastSeenAge(device, positionsMap[device.id]),
      });
    });
    list.sort((a, b) => (a.age ?? Infinity) - (b.age ?? Infinity));
    return list;
  }, [userDevices, statusById, positionsMap]);

  return {
    server,
    userDevices,
    positionsMap,
    statusById,
    todayMetersById,
    yesterdayMetersById,
    fleet,
    offlineUnits,
  };
};