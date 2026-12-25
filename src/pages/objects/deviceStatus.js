export const MOVING_SPEED_KPH_THRESHOLD = 1;
export const OFFLINE_AFTER_MS = 3 * 60 * 60 * 1000;
export const KNOTS_TO_KPH = 1.852;

export const COLOR_MOVING = '#00C853';
export const COLOR_PARKED = '#2979FF';
export const COLOR_OFFLINE = '#FF1744';
export const COLOR_NOT_CONNECTED = '#DC2626';
export const COLOR_EXPIRED = '#FF9100';

export const STATUS_COLOR = {
  moving: COLOR_MOVING,
  parked: COLOR_PARKED,
  idling: COLOR_PARKED,
  offline: COLOR_OFFLINE,
  expired: COLOR_EXPIRED,
  notConnected: COLOR_NOT_CONNECTED,
};

export const STATUS_LABEL = {
  moving: 'Moving',
  parked: 'Parked',
  idling: 'Parked',
  offline: 'Offline',
  expired: 'Expired',
  notConnected: 'Not connected yet',
};

export const STATUS_LABEL_UPPER = {
  moving: 'MOVING',
  parked: 'PARKED',
  idling: 'PARKED',
  offline: 'OFFLINE',
  notConnected: 'NOT CONNECTED',
  expired: 'EXPIRED',
  unknown: 'OFFLINE',
};

export const parseTimestampMs = (value) => {
  if (!value) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const pickLatestMs = (values) => {
  let latest = null;
  for (let i = 0; i < values.length; i += 1) {
    const ms = parseTimestampMs(values[i]);
    if (ms !== null && (latest === null || ms > latest)) latest = ms;
  }
  return latest;
};

export const getLastPacketMs = (device, position) =>
  pickLatestMs([position?.serverTime, position?.deviceTime, position?.fixTime, device?.lastUpdate]);

export const getDisplayTimeMs = (position) =>
  pickLatestMs([position?.serverTime, position?.deviceTime, position?.fixTime]);

export const formatDateTime = (ms) => {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

export const getSubtitle = (status, device, position) => {
  if (status === 'expired') return 'Expired';
  if (status === 'notConnected') return 'Not connected yet';
  return formatDateTime(getDisplayTimeMs(position) || getLastPacketMs(device, position));
};

export const isDeviceExpired = (device, nowMs = Date.now()) => {
  if (!device) return false;
  if (device.attributes?.expired === true || device.attributes?.subscriptionExpired === true) {
    return true;
  }
  const expirationMs = parseTimestampMs(device.expirationTime);
  return expirationMs !== null && expirationMs <= nowMs;
};

export const isTrueFlag = (value) => {
  if (value === true || value === 1) return true;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return (
      normalized === 'true' ||
      normalized === '1' ||
      normalized === 'on' ||
      normalized === 'yes' ||
      normalized === 'active'
    );
  }
  return false;
};

export const isFalseFlag = (value) => {
  if (value === false || value === 0) return true;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return (
      normalized === 'false' ||
      normalized === '0' ||
      normalized === 'off' ||
      normalized === 'no' ||
      normalized === 'inactive'
    );
  }
  return false;
};

export const getSpeedKnots = (position) => {
  const raw = Number(position?.speed ?? position?.attributes?.speed ?? 0);
  return Number.isFinite(raw) ? raw : 0;
};

export const getSpeedKph = (position) => getSpeedKnots(position) * KNOTS_TO_KPH;

// Above this speed a unit is moving, whatever the ignition/motion flags say
// (many devices do not send them, or send them wrong).
export const CLEARLY_MOVING_KPH = 5;

export const isPositionMoving = (position) => {
  if (!position) return false;
  const speedKph = getSpeedKph(position);
  if (speedKph <= MOVING_SPEED_KPH_THRESHOLD) return false;
  if (speedKph >= CLEARLY_MOVING_KPH) return true;
  // Between 1 and 5 kph it may be GPS drift, so still ask for both flags.
  const motion = position.attributes?.motion ?? position?.motion;
  const ignition = position.attributes?.ignition ?? position?.ignition;
  return isTrueFlag(motion) && isTrueFlag(ignition);
};

export const evaluateDeviceStatus = (device, position, nowMs = Date.now()) => {
  if (!device) {
    return {
      status: 'notConnected',
      rawStatus: 'notConnected',
      isMoving: false,
      isIdling: false,
      ignitionOn: false,
      showMarker: false,
      statusText: STATUS_LABEL.notConnected,
    };
  }

  if (isDeviceExpired(device, nowMs)) {
    return {
      status: 'expired',
      rawStatus: 'expired',
      isMoving: false,
      isIdling: false,
      ignitionOn: false,
      showMarker: false,
      statusText: STATUS_LABEL.expired,
    };
  }

  const lastPacketMs = getLastPacketMs(device, position);
  const offlineAfterMs = Number(device.attributes?.offlineThresholdMs) || OFFLINE_AFTER_MS;

  if (lastPacketMs === null) {
    return {
      status: 'notConnected',
      rawStatus: 'notConnected',
      isMoving: false,
      isIdling: false,
      ignitionOn: false,
      showMarker: false,
      statusText: STATUS_LABEL.notConnected,
    };
  }

  const elapsedMs = Math.max(0, nowMs - lastPacketMs);
  if (elapsedMs >= offlineAfterMs) {
    return {
      status: 'offline',
      rawStatus: 'offline',
      isMoving: false,
      isIdling: false,
      ignitionOn: false,
      showMarker: true,
      statusText: STATUS_LABEL.offline,
    };
  }

  const ignitionOn = isTrueFlag(position?.attributes?.ignition ?? position?.ignition);
  const motionOn = isTrueFlag(position?.attributes?.motion ?? position?.motion);
  const speedKph = getSpeedKph(position);

  if (isPositionMoving(position)) {
    return {
      status: 'moving',
      rawStatus: 'moving',
      isMoving: true,
      isIdling: false,
      ignitionOn,
      showMarker: true,
      statusText: STATUS_LABEL.moving,
    };
  }

  if (speedKph <= MOVING_SPEED_KPH_THRESHOLD && !ignitionOn && !motionOn) {
    return {
      status: 'parked',
      rawStatus: 'parked',
      isMoving: false,
      isIdling: false,
      ignitionOn: false,
      showMarker: true,
      statusText: STATUS_LABEL.parked,
    };
  }

  return {
    status: 'parked',
    rawStatus: ignitionOn ? 'idling' : 'parked',
    isMoving: false,
    isIdling: ignitionOn,
    ignitionOn,
    showMarker: true,
    statusText: STATUS_LABEL.parked,
  };
};

export const evaluateLiveStatus = (device, position, nowMs = Date.now()) => {
  const s = evaluateDeviceStatus(device, position, nowMs);
  const status = s.status;
  const isOffline = status === 'offline' || status === 'notConnected';
  const isExpired = status === 'expired';
  const speedKph = isOffline || isExpired || !s.showMarker ? 0 : Math.round(getSpeedKph(position));
  const color = STATUS_COLOR[status] || COLOR_OFFLINE;

  return {
    ...s,
    status,
    isOffline,
    isExpired,
    speedKph,
    packetTimestamp: getLastPacketMs(device, position),
    label: STATUS_LABEL_UPPER[status] || 'OFFLINE',
    subtitle: getSubtitle(status, device, position),
    statusText: getSubtitle(status, device, position),
    color,
    dot: color,
  };
};

export default evaluateDeviceStatus;