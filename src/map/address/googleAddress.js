import { useEffect, useRef, useState } from 'react';
import { loadGeocodingLibrary } from '../googleMaps';

const STORAGE_KEY = 'tl_google_address_v15';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse';
const BIGDATACLOUD_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

const MAX_STORED = 2000;
const MAX_RECENT = 60;
const FAIL_RETRY_MS = 15000;
const AUTO_RETRY_MS = 15000;
const REQUEST_TIMEOUT_MS = 8000;
const CACHE_PRECISION = 4;
const NEARBY_REUSE_METERS = 60;
const STALE_KEEP_METERS = 300;
const PUBLIC_API_MIN_INTERVAL = 1100;
const LOOKUP_DEBOUNCE_MS = 150;

const memory = new Map();
const inflight = new Map();
const failedAt = new Map();
let recent = [];
const partsByKey = new Map();

let loaded = false;
let lastRequestTime = 0;
let epoch = 0;
let serverGeocodeOff = false;
let nominatimOffUntil = 0;
let googleOffUntil = 0;

const envProxy = () => {
  try {
    return (
      import.meta.env?.VITE_NOMINATIM_URL ||
      import.meta.env?.VITE_GEOCODE_PROXY ||
      ''
    ).trim();
  } catch {
    return '';
  }
};

export const resolveGoogleKey = () => 'nominatim';

const resolveGeocoderUrl = (server) => {
  const attrs = server?.attributes || {};
  return envProxy() || attrs.nominatimUrl || NOMINATIM_URL;
};

let jobs = [];
let draining = false;
let seq = 0;
const jobByKey = new Map();
const pinnedKeys = new Set();

const takeTurn = () => {
  const at = Math.max(Date.now(), lastRequestTime + PUBLIC_API_MIN_INTERVAL);
  lastRequestTime = at;
  return new Promise((r) => setTimeout(r, at - Date.now()));
};

const runNow = async (job) => {
  try {
    await takeTurn();
    job.resolve(job.skip?.() ? '' : await job.task());
  } catch (e) {
    job.reject(e);
  }
};

const drain = async () => {
  if (draining) return;
  draining = true;
  while (jobs.length) {
    jobs.sort((x, y) => y.priority - x.priority || x.seq - y.seq);
    const job = jobs.shift();
    if (job.skip?.()) {
      job.resolve('');
      continue;
    }
    await takeTurn();
    try {
      job.resolve(await job.task());
    } catch (e) {
      job.reject(e);
    }
  }
  draining = false;
};

const enqueueIfPublic = (urlString, task, { key, priority = 0, skip } = {}) => {
  if (!String(urlString).includes('nominatim.openstreetmap.org')) return task();
  return new Promise((resolve, reject) => {
    const job = { task, priority, skip, resolve, reject, seq: (seq += 1) };
    if (priority > 0) {
      runNow(job);
      return;
    }
    if (key) jobByKey.set(key, job);
    jobs.push(job);
    drain();
  });
};

const bumpPriority = (key, priority) => {
  if (priority > 0) pinnedKeys.add(key);
  const job = jobByKey.get(key);
  if (job && priority > 0 && jobs.includes(job)) {
    jobs = jobs.filter((j) => j !== job);
    runNow(job);
  }
};

const isCoordinate = (lat, lng) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  Math.abs(lat) <= 90 &&
  Math.abs(lng) <= 180 &&
  !(lat === 0 && lng === 0);

const distanceMeters = (lat1, lng1, lat2, lng2) => {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const addressCacheKey = (lat, lng) => {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!isCoordinate(latitude, longitude)) return null;
  return `${latitude.toFixed(CACHE_PRECISION)},${longitude.toFixed(CACHE_PRECISION)}`;
};

export const formatCoordFallback = () => '';

const keyToCoords = (key) => {
  const [la, ln] = String(key).split(',').map(Number);
  return isCoordinate(la, ln) ? { lat: la, lng: ln } : null;
};

const isCoordinateString = (str) =>
  /^-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+$/.test(String(str || '').trim());

const isBadAddress = (addr) => {
  const clean = String(addr || '').trim();
  if (!clean) return true;
  if (isCoordinateString(clean)) return true;
  if (/unnamed|unknown|fetching|loading|n\/a/i.test(clean)) return true;
  return false;
};

const sanitizeSegment = (raw) => {
  let s = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!s) return '';
  s = s.replace(/\b[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\b/gi, '').trim();
  if (!s || /unnamed|unknown|fetching|loading|n\/a/i.test(s)) return '';
  if (isCoordinateString(s) || /°|-?\d{1,3}\.\d{3,}/.test(s)) return '';
  return s;
};

const buildCleanHierarchy = (rawParts) => {
  const parts = [];
  for (const item of rawParts) {
    const value = sanitizeSegment(item);
    if (!value) continue;
    if (!parts.some((p) => p.toLowerCase() === value.toLowerCase())) {
      parts.push(value);
    }
  }
  return parts.join(', ');
};

const cleanRawAddressString = (raw) => {
  if (isBadAddress(raw)) return '';
  return buildCleanHierarchy(String(raw).split(','));
};

const rememberRecent = (lat, lng, address, parts) => {
  const cleaned = cleanRawAddressString(address);
  if (!cleaned) return;
  recent = recent.filter((r) => !(r.lat === lat && r.lng === lng));
  recent.push({ lat, lng, address: cleaned, parts });
  if (recent.length > MAX_RECENT) recent.shift();
};

const nearestKnown = (lat, lng, maxMeters) => {
  let best = null;
  let bestDist = maxMeters;
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const r = recent[i];
    const d = distanceMeters(lat, lng, r.lat, r.lng);
    if (d <= bestDist && !isBadAddress(r.address)) {
      best = r;
      bestDist = d;
    }
  }
  return best;
};

const loadStored = () => {
  if (loaded) return;
  loaded = true;
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(raw)) {
      raw.forEach(([key, value, parts]) => {
        const cleaned = cleanRawAddressString(value);
        if (typeof key === 'string' && cleaned) {
          memory.set(key, cleaned);
          if (parts) partsByKey.set(key, parts);
          const c = keyToCoords(key);
          if (c) rememberRecent(c.lat, c.lng, cleaned, parts);
        }
      });
    }
  } catch {}
};

let persistTimer = null;
const persist = () => {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const entries = Array.from(memory.entries())
        .slice(-MAX_STORED)
        .map(([key, value]) => [key, value, partsByKey.get(key)]);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {}
  }, 1500);
};

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      epoch += 1;
      loaded = false;
      memory.clear();
      partsByKey.clear();
      inflight.clear();
      failedAt.clear();
      recent = [];
      loadStored();
    }
  });
}

const saveAddress = (key, address, parts) => {
  const clean = cleanRawAddressString(address);
  if (!clean) return;
  memory.delete(key);
  memory.set(key, clean);
  partsByKey.set(key, parts);
  while (memory.size > MAX_STORED) {
    const oldest = memory.keys().next().value;
    memory.delete(oldest);
    partsByKey.delete(oldest);
  }
  const c = keyToCoords(key);
  if (c) rememberRecent(c.lat, c.lng, clean, parts);
  persist();
};

export const getCachedGoogleAddress = (cacheKey) => {
  loadStored();
  if (!cacheKey) return '';
  return cleanRawAddressString(memory.get(cacheKey) || '');
};

const isDetailedAddress = (addr) =>
  cleanRawAddressString(addr)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean).length >= 2;

const FIELDS = ['place', 'road', 'house', 'area', 'ward', 'city', 'district', 'province', 'postcode', 'country'];

const toParts = (raw) =>
  Object.fromEntries(FIELDS.map((f) => [f, sanitizeSegment(raw[f])]));

const mergeParts = (base, extra) =>
  Object.fromEntries(FIELDS.map((f) => [f, base?.[f] || extra?.[f] || '']));

const formatParts = (p) =>
  p
    ? buildCleanHierarchy([
        p.place,
        [p.house, p.road].filter(Boolean).join(' '),
        p.area,
        p.ward,
        p.city,
        p.district,
        p.province,
        p.country,
      ])
    : '';

const osmParts = (data) => {
  const a = data?.address || {};
  const road = a.road || a.pedestrian || a.highway;
  const place =
    data?.name && data.name !== road
      ? data.name
      : a.amenity || a.hospital || a.building || a.shop || a.office || a.tourism || a.leisure;
  return toParts({
    place,
    road,
    house: a.house_number,
    area: a.neighbourhood || a.suburb || a.quarter || a.residential || a.hamlet || a.village,
    ward: a.city_district || a.borough || a.ward,
    city: a.city || a.town || a.municipality,
    district: a.county || a.state_district || a.district,
    province: a.state || a.province || a.region,
    postcode: a.postcode,
    country: a.country,
  });
};

export const formatGoogleAddress = (data) => formatParts(osmParts(data));

const googleParts = (results) => {
  const list = Array.isArray(results) ? results : [];
  const find = (...types) => {
    for (const type of types) {
      for (const res of list) {
        const comp = (res.address_components || []).find((x) => (x.types || []).includes(type));
        const name = sanitizeSegment(comp?.long_name);
        if (name) return name;
      }
    }
    return '';
  };
  const closest = list.find((r) => (r.address_components || []).some((x) => x.types?.includes('route')));
  const own = (type) => closest?.address_components.find((x) => x.types?.includes(type))?.long_name;
  return toParts({
    road: own('route'),
    house: own('street_number'),
    area: find('neighborhood', 'sublocality_level_2', 'sublocality_level_1', 'sublocality'),
    city: find('locality'),
    district: find('administrative_area_level_2'),
    province: find('administrative_area_level_1'),
    postcode: find('postal_code'),
    country: find('country'),
  });
};

const bigDataCloudParts = (data) => {
  const names = (data?.localityInfo?.administrative || []).map((x) => x.name);
  const city = data?.city || '';
  return toParts({
    area: data?.locality && data.locality !== city ? data.locality : '',
    city,
    district: names.find((n) => /district/i.test(n || '')),
    province: data?.principalSubdivision,
    postcode: data?.postcode,
    country: data?.countryName,
  });
};

const diag = { server: '-', google: '-', osm: '-', bdc: '-' };
if (typeof window !== 'undefined') window.__TL_ADDR_DIAG__ = diag;

if (typeof window !== 'undefined') {
  setTimeout(() => Promise.resolve(loadGeocodingLibrary()).catch(() => {}), 0);
}

const geocodeWithGoogleRaw = async (lat, lng) => {
  if (Date.now() < googleOffUntil) {
    diag.google = 'skipped';
    return '';
  }
  await loadGeocodingLibrary().catch(() => {});
  if (!window.google?.maps?.Geocoder) {
    diag.google = 'not loaded';
    return '';
  }
  return new Promise((resolve) => {
    try {
      new window.google.maps.Geocoder().geocode({ location: { lat, lng } }, (results, status) => {
        diag.google = status;
        if (status === 'REQUEST_DENIED') googleOffUntil = Date.now() + 300000;
        else if (status === 'OVER_QUERY_LIMIT') googleOffUntil = Date.now() + 60000;
        if (status !== 'OK' || !results?.length) {
          resolve('');
          return;
        }
        resolve(googleParts(results));
      });
    } catch {
      resolve('');
    }
  });
};

const geocodeWithGoogle = (lat, lng) =>
  new Promise((resolve) => {
    const timer = setTimeout(() => {
      diag.google = 'timeout';
      googleOffUntil = Date.now() + 120000;
      resolve('');
    }, 3500);
    geocodeWithGoogleRaw(lat, lng).then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      () => {
        clearTimeout(timer);
        resolve('');
      },
    );
  });

const serverGeocode = async (lat, lng) => {
  if (serverGeocodeOff) return '';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const r = await fetch(`/api/server/geocode?latitude=${lat}&longitude=${lng}`, {
      credentials: 'include',
      signal: controller.signal,
      headers: { Accept: 'text/plain, application/json;q=0.9, */*;q=0.8' },
    });
    diag.server = `HTTP ${r.status}`;
    if (!r.ok) {
      if ([400, 404, 405, 406, 501].includes(r.status)) serverGeocodeOff = true;
      return '';
    }
    const t = (await r.text()).trim();
    if (!t || /^[{<\[]/.test(t)) return '';
    return cleanRawAddressString(t.replace(/^"|"$/g, ''));
  } catch {
    diag.server = 'network/timeout';
    return '';
  } finally {
    clearTimeout(timeout);
  }
};

const nominatimLookup = async (baseUrl, lat, lng) => {
  const isPublicOsm = String(baseUrl).includes('nominatim.openstreetmap.org');
  if (isPublicOsm && Date.now() < nominatimOffUntil) {
    diag.osm = 'skipped';
    return '';
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const url = new URL(baseUrl, window.location.origin);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('lat', String(lat));
    url.searchParams.set('lon', String(lng));
    url.searchParams.set('zoom', '18');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('accept-language', 'en');
    const response = await fetch(url.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    diag.osm = `HTTP ${response.status}`;
    if (!response.ok) {
      if (isPublicOsm) nominatimOffUntil = Date.now() + 60000;
      throw new Error(`Nominatim HTTP ${response.status}`);
    }
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    return osmParts(data);
  } catch {
    diag.osm = 'blocked/network/timeout';
    if (isPublicOsm) nominatimOffUntil = Date.now() + 60000;
    return '';
  } finally {
    clearTimeout(timeout);
  }
};

const bigDataCloudLookup = async (lat, lng) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `${BIGDATACLOUD_URL}?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
    const r = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    diag.bdc = `HTTP ${r.status}`;
    if (!r.ok) return '';
    const data = await r.json();
    return bigDataCloudParts(data);
  } catch {
    diag.bdc = 'network/timeout';
    return '';
  } finally {
    clearTimeout(timeout);
  }
};

export const nearestKnownAddress = (lat, lng, maxMeters = 300) => {
  loadStored();
  return nearestKnown(Number(lat), Number(lng), maxMeters)?.address || '';
};

export const getAddressParts = (latitude, longitude) => {
  const lat = Number(latitude);
  const lng = Number(longitude);
  const key = addressCacheKey(lat, lng);
  if (!key) return null;
  loadStored();
  return partsByKey.get(key) || nearestKnown(lat, lng, NEARBY_REUSE_METERS)?.parts || null;
};

export const fetchGoogleAddress = async (latitude, longitude, server, options = {}) => {
  const lat = Number(latitude);
  const lng = Number(longitude);
  const cacheKey = addressCacheKey(lat, lng);
  if (!cacheKey) return '';

  loadStored();
  const priority = options.priority || 0;

  if (!options.force) {
    const cached = getCachedGoogleAddress(cacheKey);
    if (cached && isDetailedAddress(cached)) return cached;
    const near = nearestKnown(lat, lng, NEARBY_REUSE_METERS);
    if (near && isDetailedAddress(near.address)) return near.address;
    const failed = failedAt.get(cacheKey);
    if (failed && Date.now() - failed < FAIL_RETRY_MS) return cached || near?.address || '';
  }

  if (inflight.has(cacheKey)) {
    bumpPriority(cacheKey, priority);
    return inflight.get(cacheKey);
  }

  const baseUrl = resolveGeocoderUrl(typeof server === 'object' ? server : null);
  const requestEpoch = epoch;
  if (priority > 0) pinnedKeys.add(cacheKey);
  const stale = () =>
    !pinnedKeys.has(cacheKey) && typeof options.isStale === 'function' && options.isStale();

  let settled = false;
  let parts = null;

  const add = (found) => {
    if (found) parts = mergeParts(parts, found);
  };

  const done = () => {
    const address = formatParts(parts);
    if (!address || requestEpoch !== epoch) return '';
    failedAt.delete(cacheKey);
    saveAddress(cacheKey, address, parts);
    return address;
  };

  const request = (async () => {
    try {
      if (stale() || requestEpoch !== epoch) return '';

      const [google, osm] = await Promise.all([
        geocodeWithGoogle(lat, lng),
        enqueueIfPublic(baseUrl, () => nominatimLookup(baseUrl, lat, lng), {
          key: cacheKey,
          priority,
          skip: () => stale() || requestEpoch !== epoch,
        }),
      ]);

      add(osm);
      add(google);
      if (parts?.area && parts.city && parts.district && parts.province) return done();

      add(await bigDataCloudLookup(lat, lng));
      if (formatParts(parts)) return done();

      const fromServer = await serverGeocode(lat, lng);
      if (fromServer) {
        saveAddress(cacheKey, fromServer, null);
        return fromServer;
      }

      if (requestEpoch !== epoch) return '';

      failedAt.set(cacheKey, Date.now());
      return nearestKnown(lat, lng, NEARBY_REUSE_METERS)?.address || '';
    } catch {
      if (requestEpoch === epoch) failedAt.set(cacheKey, Date.now());
      return done() || nearestKnown(lat, lng, NEARBY_REUSE_METERS)?.address || '';
    } finally {
      jobByKey.delete(cacheKey);
      pinnedKeys.delete(cacheKey);
      settled = true;
      if (inflight.get(cacheKey) === request) inflight.delete(cacheKey);
    }
  })();

  if (!settled) inflight.set(cacheKey, request);
  return request;
};

const useAddressState = (latitude, longitude, server, hookOptions = {}) => {
  const lat = Number(latitude);
  const lng = Number(longitude);
  const cacheKey = addressCacheKey(lat, lng);
  const priority = hookOptions.priority || 0;
  const [retry, setRetry] = useState(0);
  const latestKey = useRef(cacheKey);
  latestKey.current = cacheKey;

  const [state, setState] = useState({
    key: null,
    address: '',
    lat: null,
    lng: null,
    loading: false,
    failed: false,
  });

  useEffect(() => {
    let cancelled = false;
    let retryTimer = null;

    if (!cacheKey) {
      setState({ key: null, address: '', lat: null, lng: null, loading: false, failed: false });
      return undefined;
    }

    loadStored();
    const cached = getCachedGoogleAddress(cacheKey);
    const near = nearestKnown(lat, lng, NEARBY_REUSE_METERS)?.address || '';
    const instant = isDetailedAddress(cached) ? cached : isDetailedAddress(near) ? near : '';
    if (instant) {
      setState({ key: cacheKey, address: instant, lat, lng, loading: false, failed: false });
      return undefined;
    }

    setState((prev) => ({ ...prev, key: cacheKey, loading: true, failed: false }));

    const timer = setTimeout(async () => {
      const address = await fetchGoogleAddress(lat, lng, server, {
        isStale: () => cancelled || latestKey.current !== cacheKey,
        priority,
      });
      if (cancelled) return;
      if (address) {
        setState({ key: cacheKey, address, lat, lng, loading: false, failed: false });
      } else {
        setState((prev) => ({ ...prev, key: cacheKey, loading: false, failed: true }));
        retryTimer = setTimeout(() => {
          if (!cancelled) setRetry((n) => n + 1);
        }, AUTO_RETRY_MS);
      }
    }, priority > 0 ? 0 : LOOKUP_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [cacheKey, lat, lng, server, priority, retry]);

  let address = cleanRawAddressString(state.address);
  if (
    address &&
    isCoordinate(lat, lng) &&
    isCoordinate(state.lat, state.lng) &&
    distanceMeters(lat, lng, state.lat, state.lng) > STALE_KEEP_METERS
  ) {
    address = '';
  }

  return {
    address: cacheKey ? address : '',
    parts: cacheKey ? getAddressParts(lat, lng) : null,
    loading: Boolean(cacheKey) && (state.loading || state.key !== cacheKey) && !address,
    failed: Boolean(cacheKey) && state.failed && state.key === cacheKey && !address,
  };
};

export const useGoogleAddress = (latitude, longitude, server) =>
  useAddressState(latitude, longitude, server).address;

export const useGoogleAddressStatus = (latitude, longitude, server, hookOptions) => {
  const { address, parts, loading, failed } = useAddressState(latitude, longitude, server, hookOptions);
  return { address, parts, loading, failed, available: Boolean(address) };
};
