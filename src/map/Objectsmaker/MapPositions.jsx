import { BRAND } from '../../brand';

export const TELEPORT_THRESHOLD_METERS = 6000;
export const DEFAULT_PACKET_INTERVAL_MS = 10000;
export const SILENT_REFRESH_MS = 4000;
export const INITIAL_FIT_MAX_ZOOM = 15;
export const SELECT_ZOOM = 17;
export const SELECT_MIN_ZOOM = 17;
export const OFFLINE_TIMEOUT_MS = 3 * 60 * 60 * 1000;

export const MARKER_STATUS_COLORS = {
  moving: '#047857',
  parked: '#1D4ED8',
  offline: '#B91C1C',
  expired: '#B45309',
};

const COORD_PATTERN = /^\s*-?\d{1,3}(\.\d+)?\s*[,;]\s*-?\d{1,3}(\.\d+)?\s*$/;
const HEX_COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

const pad2 = (value) => String(value).padStart(2, '0');

const toFiniteNumber = (value) => {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

export const isValidCoordinate = (lat, lng) => {
  const latitude = toFiniteNumber(lat);
  const longitude = toFiniteNumber(lng);
  if (latitude === null || longitude === null) return false;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return false;
  if (latitude === 0 && longitude === 0) return false;
  return true;
};

export const normalizeDeviceId = (id) => {
  if (id === null || id === undefined) return null;
  const value = String(id).trim();
  if (!value) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : value;
};

export const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export const cleanAddressText = (rawAddress) => {
  const trimmed = typeof rawAddress === 'string' ? rawAddress.trim() : '';
  return trimmed && !COORD_PATTERN.test(trimmed) ? trimmed : '';
};
const addressCache = new Map();
export const resolveAddressName = (rawAddress, lat, lng) => {
  const clean = cleanAddressText(rawAddress);
  if (clean) return Promise.resolve(clean);
  if (!isValidCoordinate(lat, lng) || !window.google?.maps?.Geocoder) return Promise.resolve('');
  const key = `${Number(lat).toFixed(4)},${Number(lng).toFixed(4)}`;
  if (!addressCache.has(key)) {
    addressCache.set(key, new Promise((resolve) => {
      new window.google.maps.Geocoder().geocode({ location: { lat: Number(lat), lng: Number(lng) } }, (results, status) => {
        resolve(status === 'OK' && results?.[0] ? results[0].formatted_address : '');
      });
    }));
  }
  return addressCache.get(key);
};

export const formatTimestamp = (value) => {
  if (value === null || value === undefined || value === '') return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

export const getPositionTimestamp = (position) => {
  if (!position) return 0;
  const candidates = [
    position.fixTime,
    position.deviceTime,
    position.serverTime,
    position.timestamp,
  ];
  for (const raw of candidates) {
    if (raw === null || raw === undefined || raw === '') continue;
    const timestamp = typeof raw === 'number' ? raw : new Date(raw).getTime();
    if (Number.isFinite(timestamp) && timestamp > 0) return timestamp;
  }
  return 0;
};

export const isDeviceExpired = (device, now = Date.now()) => {
  const expiration = device?.expirationTime;
  if (!expiration) return false;
  const timestamp = typeof expiration === 'number' ? expiration : new Date(expiration).getTime();
  return Number.isFinite(timestamp) && now > timestamp;
};

export const evaluateMarkerState = (position = {}, device = {}, now = Date.now()) => {
  const gpsTimestamp = getPositionTimestamp(position);
  const hasCoordinates = isValidCoordinate(position?.latitude, position?.longitude);

  if (!hasCoordinates || gpsTimestamp <= 0) {
    return {
      visible: false,
      status: 'hidden',
      color: MARKER_STATUS_COLORS.offline,
      speedKph: 0,
      gpsTimestamp,
    };
  }

  if (isDeviceExpired(device, now)) {
    return {
      visible: false,
      status: 'expired',
      color: MARKER_STATUS_COLORS.offline,
      speedKph: 0,
      gpsTimestamp,
    };
  }

  if (now - gpsTimestamp > OFFLINE_TIMEOUT_MS) {
    return {
      visible: true,
      status: 'offline',
      color: MARKER_STATUS_COLORS.offline,
      speedKph: 0,
      gpsTimestamp,
    };
  }

  const attrs = position?.attributes || {};
  const ignition = attrs.ignition;
  const motion = attrs.motion === true || attrs.motion === 1 || attrs.motion === 'true' || attrs.motion === '1';
  const rawSpeed = Number(position?.speed ?? attrs.speed ?? 0);
  const rawSpeedKph = Number.isFinite(rawSpeed) ? Math.max(0, rawSpeed * 1.852) : 0;

  const isMoving = motion && rawSpeedKph > 1;
  if (isMoving) {
    return {
      visible: true,
      status: 'moving',
      color: MARKER_STATUS_COLORS.moving,
      speedKph: rawSpeedKph,
      gpsTimestamp,
    };
  }

  return {
    visible: true,
    status: 'parked',
    color: MARKER_STATUS_COLORS.parked,
    speedKph: 0,
    gpsTimestamp,
  };
};

export const calculateHaversineDistance = (lat1, lon1, lat2, lon2) => {
  const latitude1 = toFiniteNumber(lat1);
  const longitude1 = toFiniteNumber(lon1);
  const latitude2 = toFiniteNumber(lat2);
  const longitude2 = toFiniteNumber(lon2);
  if (latitude1 === null || longitude1 === null || latitude2 === null || longitude2 === null) {
    return 0;
  }
  const radians = Math.PI / 180;
  const earthRadiusMeters = 6371000;
  const dLat = (latitude2 - latitude1) * radians;
  const dLon = (longitude2 - longitude1) * radians;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(latitude1 * radians) *
      Math.cos(latitude2 * radians) *
      Math.sin(dLon / 2) ** 2;
  const safeA = Math.min(1, Math.max(0, a));
  return earthRadiusMeters * 2 * Math.atan2(Math.sqrt(safeA), Math.sqrt(1 - safeA));
};

export const getShortestAngleDelta = (startAngle, endAngle) => {
  const start = toFiniteNumber(startAngle);
  const end = toFiniteNumber(endAngle);
  if (start === null || end === null) return 0;
  const difference = end - start;
  return (((difference % 360) + 540) % 360) - 180;
};

export const getDeepStatusColor = (rawColor) => {
  const fallback = BRAND?.primary || '#00bfda';
  if (!rawColor) return fallback;
  const color = String(rawColor).toLowerCase().trim();
  if (!color) return fallback;

  if (
    color.includes('green') ||
    color === '#16a34a' ||
    color === '#10b981' ||
    color === '#22c55e' ||
    color === '#059669' ||
    color === '#4caf50'
  ) {
    return MARKER_STATUS_COLORS.moving;
  }

  if (
    color.includes('red') ||
    color === '#dc2626' ||
    color === '#ef4444' ||
    color === '#f44336' ||
    color === '#e11d48'
  ) {
    return MARKER_STATUS_COLORS.offline;
  }

  if (
    color.includes('blue') ||
    color === '#0284c7' ||
    color.includes('orange') ||
    color.includes('amber') ||
    color.includes('yellow')
  ) {
    return MARKER_STATUS_COLORS.parked;
  }

  if (HEX_COLOR_PATTERN.test(color)) return color;
  return fallback;
};
