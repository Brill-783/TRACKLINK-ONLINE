import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback, memo } from 'react';
import ReactDOM from 'react-dom';
import { useSelector, useDispatch, shallowEqual } from 'react-redux';
import {
  Typography,
  IconButton,
  Tooltip,
  CircularProgress,
  Button,
  Box,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { keyframes } from 'tss-react';
import { FormDialog, FormInput } from '../forms';
import WifiTetheringIcon from '@mui/icons-material/WifiTethering';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FilterNoneIcon from '@mui/icons-material/FilterNone';
import SettingsIcon from '@mui/icons-material/Settings';
import RouteIcon from '@mui/icons-material/Route';
import PlaceIcon from '@mui/icons-material/Place';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import SpeedIcon from '@mui/icons-material/Speed';
import NavigationIcon from '@mui/icons-material/Navigation';
import SecurityIcon from '@mui/icons-material/Security';
import ThermostatIcon from '@mui/icons-material/Thermostat';
import BuildIcon from '@mui/icons-material/Build';
import SummarizeIcon from '@mui/icons-material/Summarize';
import EvStationIcon from '@mui/icons-material/EvStation';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import DevicesOtherOutlinedIcon from '@mui/icons-material/DevicesOtherOutlined';
import PrecisionManufacturingOutlinedIcon from '@mui/icons-material/PrecisionManufacturingOutlined';
import SignalCellularAltIcon from '@mui/icons-material/SignalCellularAlt';
import SendIcon from '@mui/icons-material/Send';
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined';
import BatteryFullOutlinedIcon from '@mui/icons-material/BatteryFullOutlined';
import LocalGasStationOutlinedIcon from '@mui/icons-material/LocalGasStationOutlined';
import PowerSettingsNewIcon from '@mui/icons-material/PowerSettingsNew';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import { useDeviceEvents, eventColor, eventTime, formatEventWhen } from './StatusEvents';
import { getNetworkName } from '../networks/mobileNetworks';
import { useUnitAddress } from '../map/address/useUnitAddress';
import {
  evaluateLiveStatus,
  getDisplayTimeMs,
  isTrueFlag,
  STATUS_LABEL_UPPER,
} from '../pages/objects/deviceStatus';
import {
  getNowMs as getSyncedTimeMs,
  ingestDeviceEvents,
  useLivePositions,
  useStopInfo,
} from '../pages/objects/liveTime';
import { IMPERSONATED_USER_KEY } from '../clients/clientUtils';

// Kept so anything that imports it from this file keeps working.
export { evaluateLiveStatus };

const EMPTY_OBJ = Object.freeze({});
const EMPTY_ARR = Object.freeze([]);

const ROAD_BURN_L_PER_KM = 0.08;
const IDLE_BURN_L_PER_HR = 0.45;

const getUserStoragePrefix = () => {
  try {
    if (typeof window === 'undefined') return '';
    const impId = window.localStorage?.getItem(IMPERSONATED_USER_KEY);
    return impId ? `tl_u_${impId}__` : '';
  } catch {
    return '';
  }
};

const readStorageSafe = (key) => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const prefix = getUserStoragePrefix();
    if (prefix) {
      const scoped = window.localStorage.getItem(`${prefix}${key}`);
      if (scoped !== null && scoped !== undefined) return scoped;
    }
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorageSafe = (key, val) => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const prefix = getUserStoragePrefix();
    window.localStorage.setItem(prefix ? `${prefix}${key}` : key, val);
    if (prefix) {
      window.localStorage.setItem(key, val);
    }
  } catch {}
};

const effectiveUserId = (user) => {
  if (!user) return null;
  if (typeof window !== 'undefined') {
    const impersonated = window.localStorage?.getItem(IMPERSONATED_USER_KEY);
    if (impersonated) return Number(impersonated) || impersonated;
  }
  return user.id ?? null;
};

const isOwnGeofence = (geofence, ownerId) => {
  if (!geofence) return false;
  if (!ownerId) return true;
  const gOwner =
    geofence.userId ??
    geofence.ownerId ??
    geofence.attributes?.userId ??
    geofence.attributes?.ownerId;
  if (gOwner == null) return true;
  return String(gOwner) === String(ownerId);
};

const attrCacheByDevice = new Map();
const supplyCacheByDevice = new Map();

const mergePositionFields = (pos) => {
  if (!pos || typeof pos !== 'object') return pos;
  const attrs = pos.attributes && typeof pos.attributes === 'object' ? pos.attributes : EMPTY_OBJ;
  return {
    ...pos,
    latitude: pos.latitude ?? pos.lat ?? attrs.latitude ?? null,
    longitude: pos.longitude ?? pos.lng ?? pos.lon ?? attrs.longitude ?? null,
    speed: pos.speed ?? attrs.speed ?? 0,
    course: pos.course ?? attrs.course ?? attrs.heading ?? 0,
    address: pos.address ?? attrs.address ?? '',
    distance: pos.distance ?? attrs.distance ?? null,
    totalDistance: pos.totalDistance ?? attrs.totalDistance ?? null,
  };
};

const deviceNameCache = new Map();
const mergeAttributes = (deviceId, incomingAttrs) => {
  const key = deviceId != null ? String(deviceId) : '';
  const prev = key ? attrCacheByDevice.get(key) || EMPTY_OBJ : EMPTY_OBJ;
  const merged = {
    ...prev,
    ...(incomingAttrs && typeof incomingAttrs === 'object' ? incomingAttrs : EMPTY_OBJ),
  };
  if (key) attrCacheByDevice.set(key, merged);
  return merged;
};

const rememberSupply = (deviceId, volts) => {
  if (deviceId == null || typeof volts !== 'number' || !Number.isFinite(volts) || volts < 1) return;
  supplyCacheByDevice.set(String(deviceId), volts);
};

const getLastSupply = (deviceId) => {
  if (deviceId == null) return null;
  return supplyCacheByDevice.get(String(deviceId)) ?? null;
};

const stopSinceCache = new Map();

const EVENT_LABELS = {
  alarm: 'Alarm',
  sos: 'SOS Alert',
  powerCut: 'Power Cut',
  lowBattery: 'Low Battery',
  geofenceEnter: 'Geofence Enter',
  geofenceExit: 'Geofence Exit',
  ignitionOn: 'Ignition ON',
  ignitionOff: 'Ignition OFF',
  deviceOverspeed: 'Overspeed',
  deviceOnline: 'Online',
  deviceOffline: 'Offline',
  deviceStopped: 'Stopped',
  deviceMoving: 'Moving',
  commandResult: 'Command Reply',
  queuedCommand: 'Queued Command',
};

const getEventTitle = (evt, geofenceMap) => {
  if (!evt) return 'Event';
  const base =
    EVENT_LABELS[evt.type] ||
    (evt.type ? String(evt.type).replace(/([A-Z])/g, ' $1').trim() : 'Event');
  const geofenceId = evt.geofenceId ?? evt.attributes?.geofenceId;
  if (geofenceId != null && geofenceMap) {
    const gf =
      geofenceMap.get(geofenceId) ||
      geofenceMap.get(Number(geofenceId)) ||
      geofenceMap.get(String(geofenceId));
    if (gf?.name) return `${base} (${gf.name})`;
  }
  if (evt.attributes?.alarm) {
    return `${base}: ${evt.attributes.alarm}`;
  }
  return base;
};

const FONT_FAMILY =
  'var(--tl-font-sans, Inter, Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif)';
const TITLE_SIZE = '13.5px';
const LABEL_SIZE = '12px';
const VALUE_SIZE = '12px';
const CARD_PREFS_LS_KEY = 'tl-status-card-prefs-v14';
const FUEL_CONFIG_LS_KEY = 'tl-status-fuel-config-v7';

const COMMAND_EVENT_TYPES = new Set(['commandResult', 'queuedCommand']);
const SEEN_REPLIES_KEY = 'tl-seen-command-reply-ids';
const SENT_LS_KEY = 'tl-sent-commands';

const readSeenReplies = () => {
  try {
    const raw = JSON.parse(readStorageSafe(SEEN_REPLIES_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
};

const writeSeenReplies = (set) => {
  try {
    writeStorageSafe(SEEN_REPLIES_KEY, JSON.stringify(Array.from(set).slice(-500)));
  } catch {}
};

const recordSentCommand = (deviceId, type, message, attributes = {}, ok = true) => {
  try {
    const list = JSON.parse(readStorageSafe(SENT_LS_KEY) || '[]');
    const next = Array.isArray(list) ? list : [];
    next.push({
      id: `cmd-${Date.now()}-${deviceId}`,
      deviceId: Number(deviceId),
      type,
      time: new Date().toISOString(),
      message,
      attributes,
      error: ok ? null : 'Failed',
      status: ok ? 'sent' : 'failed',
    });
    writeStorageSafe(SENT_LS_KEY, JSON.stringify(next.slice(-500)));
  } catch {}
};

const MAIN_TANK_KEYS = ['fuel1', 'mainTank', 'fuelTank1', 'fuelTank', 'fuelLiters', 'fuelLitres', 'fuel'];
const SUB_TANK_KEYS = ['fuel2', 'subTank', 'fuelTank2', 'auxTank'];
const FUEL_USED_KEYS = ['fuelConsumption', 'consumption', 'fuelUsed', 'fuelUsage'];
const FUEL_DRAIN_KEYS = ['fuelDrop', 'fuelDrain', 'drain', 'fuelDrained'];

const parseOptionalNum = (val) => {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

const formatLitres = (value) =>
  value === null || value === undefined || !Number.isFinite(Number(value))
    ? '- L'
    : `${Number(value).toFixed(2)} L`;

let savedScrollLeft = 0;

const PIN_LS_KEY = 'tl-status-card-pinned';

export const readCardPinned = () => readStorageSafe(PIN_LS_KEY) === '1';

export const STATUS_LABELS = STATUS_LABEL_UPPER;

export const ALL_CARDS = [
  { id: 'identity', label: 'Object' },
  { id: 'sensors', label: 'Sensors' },
  { id: 'location_detail', label: 'Location' },
  { id: 'cameras', label: 'Cameras' },
  { id: 'gprs', label: 'GPRS command' },
  { id: 'driver', label: 'Driver' },
  { id: 'gps', label: 'Network' },
  { id: 'events', label: 'Recent events' },
  { id: 'security', label: 'Security' },
  { id: 'temperature', label: 'Temperature' },
  { id: 'maintenance', label: 'Services' },
  { id: 'summary', label: 'Daily stats' },
  { id: 'power', label: 'Power' },
  { id: 'fuel', label: 'Fuel' },
];

export const DEFAULT_ENABLED_CARDS = ['identity', 'sensors', 'location_detail'];

const CARD_ICONS = {
  identity: NavigationIcon,
  sensors: WifiTetheringIcon,
  location_detail: PlaceIcon,
  gprs: SendIcon,
  driver: PersonOutlinedIcon,
  gps: SignalCellularAltIcon,
  events: NotificationsActiveOutlinedIcon,
  security: SecurityIcon,
  temperature: ThermostatIcon,
  maintenance: BuildIcon,
  summary: SummarizeIcon,
  power: WifiTetheringIcon,
  fuel: EvStationIcon,
  cameras: VideocamOutlinedIcon,
};

const ALL_CARDS_MAP = ALL_CARDS.reduce((acc, c) => ({ ...acc, [c.id]: DEFAULT_ENABLED_CARDS.includes(c.id) }), {});
export const DEFAULT_CARD_ORDER = ALL_CARDS.map((c) => c.id);
const readCardOrder = (saved) => {
  let list = Array.isArray(saved) ? saved : null;
  if (!list) { try { list = JSON.parse(readStorageSafe('tl-status-card-order-v1') || 'null'); } catch {} }
  const valid = (Array.isArray(list) ? list : []).filter((id) => DEFAULT_CARD_ORDER.includes(id));
  const firstThree = ['identity', 'sensors', 'location_detail'];
  return [...firstThree, ...valid.filter((id) => !firstThree.includes(id)),
    ...DEFAULT_CARD_ORDER.filter((id) => !valid.includes(id) && !firstThree.includes(id))];
};

// The backend (user attributes) is the truth; localStorage is only a first-paint cache.
const readCardPrefs = (userPrefs) => {
  if (userPrefs && typeof userPrefs === 'object' && Object.keys(userPrefs).length) {
    return { ...ALL_CARDS_MAP, ...userPrefs, identity: true, sensors: true, location_detail: true };
  }
  let stored = null;
  try {
    stored = JSON.parse(readStorageSafe(CARD_PREFS_LS_KEY) || 'null');
  } catch {}
  return { ...ALL_CARDS_MAP, ...(stored || EMPTY_OBJ), identity: true, sensors: true, location_detail: true };
};

const readFuelConfigs = (userFuelConfigs) => {
  let stored = null;
  try {
    stored = JSON.parse(readStorageSafe(FUEL_CONFIG_LS_KEY) || 'null');
  } catch {}
  return {
    ...(stored && typeof stored === 'object' ? stored : EMPTY_OBJ),
    ...(userFuelConfigs && typeof userFuelConfigs === 'object' ? userFuelConfigs : EMPTY_OBJ),
  };
};

const VEHICLE_VOLT_KEYS = [
  'power',
  'externalVoltage',
  'extVoltage',
  'extVolt',
  'externalPower',
  'vehicleVoltage',
  'vehicleBattery',
  'supplyVoltage',
  'inVoltage',
  'voltage',
  'obdVoltage',
  'io66',
  'adc1',
  'adc2',
];
const BACKUP_VOLT_KEYS = [
  'battery',
  'batteryVoltage',
  'internalBattery',
  'internalVoltage',
  'backupVoltage',
  'intBattery',
  'io67',
];
const SAT_KEYS = [
  'sat',
  'satellites',
  'satUsed',
  'satellitesUsed',
  'satVisible',
  'gpsSatellites',
  'gpsSat',
  'gps','sat','gnssSatellites','gpsSatellitesCount','satelliteCount','io69','numSatellites',
];
const COOLANT_KEYS = [
  'coolantTemp','coolantTemperature','engineTemp','tempEngine','coolant',
  'engineCoolantTemp','obdCoolantTemp','canCoolantTemp','canEngineTemp',
  'obdEngineTemp','engineTemperature','coolant_temp','io115',
];
const DEVICE_TEMP_KEYS = [
  'deviceTemp','internalTemp','tempDevice','deviceTemperature','pcbTemp',
  'internalTemperature','batteryTemp','modemTemp','temp','temperature','io182',
];
const CARGO1_KEYS = [
  'temp1',
  'temperature1',
  'sensor1',
  'cargo1',
  'dallasTemp1',
  'fuelTemp1',
  'bleTemp1','ble1Temp','dallas1','io72','io73',
];
const CARGO2_KEYS = [
  'temp2',
  'temperature2',
  'sensor2',
  'cargo2',
  'dallasTemp2',
  'fuelTemp2',
  'bleTemp2','ble2Temp','dallas2','io74','io75',
];
const ODOMETER_METER_KEYS = [
  'odometer',
  'totalOdometer',
  'obdOdometer',
  'canOdometer',
  'can.odometer',
  'serviceOdometer',
  'io16',
];

const toCoordNumber = (value) => {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const safeParseTimestamp = (value) => {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
};

export const formatTimestamp = (timeStrOrMs) => {
  const timestamp = safeParseTimestamp(timeStrOrMs);
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '-';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const formatCustomDuration = (durationMs) => {
  // Reference style, grows s -> min -> h: 1s / 38min 14s / 73h 23min 12s
  if (!durationMs || durationMs <= 0) return '0s';
  const totalSeconds = Math.floor(durationMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}min ${seconds}s`;
  if (minutes > 0) return `${minutes}min ${seconds}s`;
  return `${seconds}s`;
};

const pickNumber = (sources, keys, scale = 1) => {
  const list = Array.isArray(sources) ? sources : [sources];
  for (let s = 0; s < list.length; s += 1) {
    const obj = list[s];
    if (!obj) continue;
    for (let i = 0; i < keys.length; i += 1) {
      const raw = obj[keys[i]];
      if (raw === undefined || raw === null || raw === '') continue;
      const value = Number(raw);
      if (Number.isFinite(value)) return value * scale;
    }
  }
  return null;
};

const toVolts = (raw) => {
  const value = Number(raw);
  if (
    raw === undefined ||
    raw === null ||
    raw === '' ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return null;
  }
  return value > 100 ? value / 1000 : value;
};

const firstVolts = (attrs, keys) => {
  for (let i = 0; i < keys.length; i += 1) {
    const volts = toVolts(attrs[keys[i]]);
    if (volts !== null) return volts;
  }
  return null;
};

const readVehicleVoltage = (attrs) => firstVolts(attrs, VEHICLE_VOLT_KEYS);

const readExternalPowerFlag = (attrs) => {
  const raw = attrs.charge ?? attrs.externalPowerConnected ?? attrs.powerConnected;
  if (raw === undefined || raw === null || raw === '') return null;
  if (raw === true || raw === 1 || raw === '1' || raw === 'true') return true;
  if (raw === false || raw === 0 || raw === '0' || raw === 'false') return false;
  return null;
};

const supplyText = (volts) => `${volts.toFixed(2)} V`;

const formatVehicleSupply = (attrs, lastSupply = null) => {
  const volts = readVehicleVoltage(attrs);
  const flag = readExternalPowerFlag(attrs);
  const lastText = lastSupply ? ` (${lastSupply.toFixed(2)} V)` : '';
  if (volts !== null) return volts >= 1 ? supplyText(volts) : `No ext${lastText}`;
  if (flag === false) return `No ext${lastText}`;
  if (flag === true) return lastSupply ? supplyText(lastSupply) : 'Connected';
  return lastSupply ? supplyText(lastSupply) : '- V';
};

const isPowerCut = (attrs) => {
  const supply = readVehicleVoltage(attrs);
  const flag = readExternalPowerFlag(attrs);
  return (
    attrs.alarm === 'powerCut' ||
    attrs.powerCut === true ||
    attrs.powerStatus === 0 ||
    attrs.externalPower === 0 ||
    (supply !== null && supply < 1) ||
    (supply === null && flag === false)
  );
};

const readBackupVoltage = (attrs) => {
  const real = firstVolts(attrs, BACKUP_VOLT_KEYS);
  if (real !== null) return { volts: real, estimated: false };
  const level = Number(attrs.batteryLevel);
  if (
    attrs.batteryLevel !== undefined &&
    Number.isFinite(level) &&
    level >= 0 &&
    level <= 100
  ) {
    return { volts: 3.4 + (level / 100) * 0.8, estimated: true };
  }
  return { volts: null, estimated: false };
};

const formatVolts = (volts, estimated = false) =>
  volts === null ? '- V' : `${estimated ? '~' : ''}${volts.toFixed(2)} V`;

const readSatellites = (attrs) => {
  const n = pickNumber(attrs, SAT_KEYS);
  return n === null ? '-' : String(Math.round(n));
};

const readDoorState = (attrs) => {
  const raw = attrs.door ?? attrs.doorOpen ?? attrs.doorStatus ?? attrs.door1 ?? attrs.din1 ?? attrs.digitalInput1 ?? attrs.io1 ?? attrs.status?.door;
  if (raw === undefined || raw === null || raw === '') return '-';
  if (
    raw === true ||
    raw === 1 ||
    raw === '1' ||
    raw === 'true' ||
    raw === 'open'
  ) {
    return 'Doors Open';
  }
  return 'Closed';
};

const readSignalPercent = (attrs, network) => {
  let raw =
    attrs.rssi ??
    attrs.gsm ??
    attrs.signal ??
    attrs.gsmSignal ??
    attrs.gsmLevel ??
    attrs.signalStrength ??
    attrs.csq ??
    attrs.io21;
  if (raw === undefined || raw === null || raw === '') {
    raw = network?.cellTowers?.[0]?.signalStrength;
  }
  const value = Number(raw);
  if (raw === undefined || raw === null || raw === '' || !Number.isFinite(value)) return null;
  if (value < 0) {
    return Math.max(0, Math.min(100, Math.round(((value + 113) / 62) * 100)));
  }
  if (value <= 5) return Math.round((value / 5) * 100);
  if (value <= 31) return Math.round((value / 31) * 100);
  return Math.min(100, Math.round(value));
};

const formatTemp = (val) => {
  const n = Number(val);
  if (
    val === undefined ||
    val === null ||
    val === '' ||
    !Number.isFinite(n) ||
    n < -50 ||
    n > 150
  ) {
    return '- °C';
  }
  return `${n.toFixed(1)} °C`;
};

const pickTemp = (attrs, keys, tenthsKeys = []) => {
  const sources = [attrs, attrs?.can, attrs?.obd, attrs?.sensors].filter(Boolean);
  const plain = pickNumber(sources, keys);
  if (plain !== null && plain >= -50 && plain <= 150) return plain;
  if (plain !== null && plain / 10 >= -50 && plain / 10 <= 150) return plain / 10;
  const tenths = pickNumber(sources, tenthsKeys, 0.1);
  if (tenths !== null && tenths >= -50 && tenths <= 150) return tenths;
  return null;
};

const pickTempByPattern = (attrs, pattern) => {
  const sources = [attrs, attrs?.can, attrs?.obd, attrs?.sensors].filter(Boolean);
  for (const src of sources) {
    for (const [key, raw] of Object.entries(src)) {
      if (!pattern.test(key)) continue;
      const n = Number(String(raw).replace(/[^0-9.\-]/g, ''));
      if (!Number.isFinite(n)) continue;
      if (n >= -50 && n <= 150) return n;
      if (n / 10 >= -50 && n / 10 <= 150) return n / 10;
    }
  }
  return null;
};

const readOdometerKm = (position, attrs, deviceAttrs) => {
  const sources = [attrs, position, deviceAttrs];
  for (let i = 0; i < sources.length; i += 1) {
    const meters = pickNumber(sources[i], ODOMETER_METER_KEYS);
    if (meters !== null && meters > 0) return meters / 1000;
    const km = pickNumber(sources[i], ['mileage', 'odometerKm']);
    if (km !== null && km > 0) return km;
  }
  const gpsMeters = pickNumber([attrs, position, deviceAttrs], ['totalDistance']);
  if (gpsMeters !== null && gpsMeters > 0) return gpsMeters / 1000;
  return null;
};

const ACCENT = 'var(--tl-btn-accent, var(--tl-accent, #20aab2))';

const bonePulse = keyframes({ '50%': { opacity: 0.5 } });

const thinScroll = (size) => ({
  scrollbarWidth: 'thin',
  scrollbarColor: '#C9CED6 transparent',
  '@supports selector(::-webkit-scrollbar)': {
    scrollbarWidth: 'auto',
    scrollbarColor: 'auto',
  },
  '&::-webkit-scrollbar': { width: size, height: size },
  '&::-webkit-scrollbar-track': { background: 'transparent' },
  '&::-webkit-scrollbar-thumb': { background: '#C9CED6', borderRadius: 99 },
  '&::-webkit-scrollbar-thumb:hover': { background: '#AEB5C0' },
});

const useStyles = makeStyles()(() => ({
  rootContainer: {
    position: 'absolute',
    left: 'calc(var(--tl-card-left, var(--tl-panel-offset, 12px)) + 10px + env(safe-area-inset-left, 0px))',
    right: 'calc(10px + env(safe-area-inset-right, 0px))',
    bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
    zIndex: 1210,
    pointerEvents: 'none',
    fontFamily: FONT_FAMILY,
    zoom: 1,
    transform: 'none',
    '@media (max-width: 899.95px)': {
      left: 'calc(4px + env(safe-area-inset-left, 0px))',
      right: 'calc(4px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
    },
    '&, & *': {
      boxSizing: 'border-box',
      fontFamily: `${FONT_FAMILY} !important`,
    },
  },
  rootCollapsed: {
    left: 'auto',
    '@media (max-width: 599.95px)': { left: 'auto' },
  },
  fab: {
    pointerEvents: 'auto',
    width: '34px',
    height: '34px',
    borderRadius: '9px',
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    boxShadow: '0 4px 14px rgba(15, 23, 42, 0.16)',
    color: ACCENT,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    touchAction: 'manipulation',
    '&:hover': { backgroundColor: '#F8FAFC' },
  },
  panelPaper: {
    pointerEvents: 'auto',
    display: 'flex',
    width: '100%',
    height: 'clamp(204px, 25vh, 218px)',
    backgroundColor: '#FFFFFF',
    border: '1px solid #E3E8EE',
    borderRadius: '12px',
    padding: '8px',
    boxShadow: '0 10px 28px -8px rgba(15, 23, 42, 0.22), 0 1px 3px rgba(15, 23, 42, 0.06)',
    overflow: 'hidden',
    '@media (max-width: 899.95px)': {
      height: '196px',
      padding: '6px',
      borderRadius: '14px',
    },
    '@media (max-width: 599.95px)': { height: '196px', padding: '4px' },
  },
  mainRow: {
    display: 'flex',
    alignItems: 'stretch',
    flex: '1 1 auto',
    minWidth: 0,
    minHeight: 0,
    gap: '8px',
    '@media (max-width: 899.95px)': { gap: '4px' },
    '@media (max-width: 599.95px)  ': { position: 'relative' },
  },
  cardsScrollArea: {
    display: 'flex',
    flex: '1 1 0%',
    minWidth: 0,
    minHeight: 0,
    gap: '8px',
    overflowX: 'auto',
    overflowY: 'hidden',
    overscrollBehaviorX: 'contain',
    WebkitOverflowScrolling: 'touch',
    paddingBottom: '1px',
    '@media (max-width: 899.95px)': {
      gap: '6px',
      scrollSnapType: 'x mandatory',
    },
    ...thinScroll(6),
  },
  card: {
    flex: '1 0 220px',
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    backgroundColor: '#FFFFFF',
    border: '1px solid #E3E8EE',
    borderRadius: '12px',
    overflow: 'hidden',
    '@media (max-width: 1399.95px)': { flex: '1 0 220px' },
    '@media (max-width: 899.95px)': {
      flex: '0 0 calc(50% - 3px)',
      scrollSnapAlign: 'start',
      borderRadius: '10px',
    },
    '@media (max-width: 599.95px)': { flex: '0 0 100%' },
  },
  sensorsCard: {
    flex: '1.3 0 380px',
    '@media (max-width: 1399.95px)': { flex: '1.3 0 370px' },
    '@media (max-width: 899.95px)': { flex: '0 0 calc(50% - 3px)' },
    '@media (max-width: 599.95px)': { flex: '0 0 100%' },
  },
  identityCard: {
    flex: '1.25 0 320px',
    '@media (max-width: 1399.95px)': { flex: '1.25 0 300px' },
    '@media (max-width: 899.95px)': { flex: '0 0 calc(50% - 3px)' },
    '@media (max-width: 599.95px)': { flex: '0 0 100%' },
  },
  locationCard: {
    flex: '1.7 0 420px',
    '@media (max-width: 1399.95px)': { flex: '1.7 0 400px' },
    '@media (max-width: 899.95px)': { flex: '0 0 calc(50% - 3px)' },
    '@media (max-width: 599.95px)': { flex: '0 0 100%' },
  },
  skeletonBone: {
    borderRadius: '6px',
    flexShrink: 0,
    backgroundColor: '#EEF2F5',
    animation: `${bonePulse} 1.4s ease-in-out infinite`,
    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '34px',
    padding: '0 11px',
    borderBottom: '1px solid #E8ECF1',
    fontSize: `${TITLE_SIZE} !important`,
    fontWeight: '600 !important',
    color: '#1E293B',
    flexShrink: 0,
    '@media (max-width: 899.95px)': { height: '38px', padding: '0 12px', fontSize: '14px !important' },
    '@media (max-width: 899.95px) ': { height: '34px', padding: '0 10px', fontSize: '13.5px !important' },
    '@media (max-width: 599.95px)  ': { paddingRight: '68px' },
  },
  content: {
    flex: '1 1 0%',
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    padding: '2px 12px 4px',
    '@media (max-width: 899.95px)': { padding: '4px 12px 6px' },
    display: 'flex',
    flexDirection: 'column',
    ...thinScroll(5),
    '@media (max-width: 899.95px) ': { padding: '2px 10px 4px' },
    '@media (max-width: 359.95px)': { padding: '2px 8px 4px' },
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    flexShrink: 0,
    minHeight: '26px',
    padding: '3px 0',
    gap: '8px',
    borderBottom: '1px solid #EEF1F5',
    fontSize: VALUE_SIZE,
    '@media (max-width: 899.95px)': { fontSize: VALUE_SIZE, minHeight: '26px', padding: '4px 0', gap: '10px' },
    '&:first-of-type': { paddingTop: '1px' },
    '&:last-child': { borderBottom: 'none' },
    '@media (max-width: 899.95px) ': { minHeight: '26px', padding: '3px 0', gap: '8px' },
    '@media (max-width: 359.95px)': { gap: '6px', fontSize: '12px' },
  },
  label: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    width: 'max-content',
    minWidth: '104px',
    maxWidth: '52%',
    flexShrink: 0,
    fontSize: LABEL_SIZE,
    fontWeight: '600 !important',
    color: '#334155',
    whiteSpace: 'normal',
    lineHeight: 1.25,
    '& svg': { fontSize: 14, color: '#94A3B8', flexShrink: 0 },
    '@media (max-width: 599.95px)': {
      width: 'max-content',
      minWidth: '104px',
      fontSize: '12px !important',
      gap: '4px',
    },
    '@media (max-width: 899.95px) ': { width: 'max-content', minWidth: '76px' },
    '@media (max-width: 359.95px)': { width: 'max-content', minWidth: '82px', fontSize: '12px !important' },
  },
  spinner: {
    color: `${ACCENT} !important`,
    flexShrink: 0,
  },
  cardLoading: {
    position: 'relative',
    '& > div': { opacity: 0.45 },
    '& > span': {
      position: 'absolute',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      lineHeight: 0,
    },
  },
  identityLabel: {
    width: '76px',
    minWidth: '76px !important',
  },
  value: {
    display: 'flex',
    alignItems: 'center',
    flex: '1 1 0%',
    minWidth: 0,
    fontSize: VALUE_SIZE,
    fontWeight: '400 !important',
    color: '#1E293B',
    fontVariantNumeric: 'tabular-nums',
    '@media (max-width: 899.95px)': { fontSize: VALUE_SIZE },
    '@media (max-width: 899.95px) ': { flex: '1 1 auto', width: '100%', lineHeight: 1.3 },
    '@media (max-width: 359.95px)': { fontSize: '12px' },
  },
  valueText: {
    minWidth: 0,
    flex: '1 1 auto',
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    lineHeight: 1.3,
  },
  addressText: {
    minWidth: 0,
    flex: '1 1 auto',
    fontSize: '12px !important',
    fontWeight: '400 !important',
    color: '#1E293B',
    whiteSpace: 'normal',
    overflowWrap: 'break-word',
    lineHeight: 1.32,
    '@media (max-width: 359.95px)': { fontSize: '12px !important', lineHeight: 1.25 },
  },
  locGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: '16px',
    width: '100%',
    '@media (max-width: 599.95px)': { columnGap: '10px' },
    '@media (max-width: 899.95px) ': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  locItem: {
    display: 'flex',
    alignItems: 'center',
    minHeight: '26px',
    padding: '2px 0',
    gap: '6px',
    minWidth: 0,
    borderBottom: '1px solid #EEF1F5',
    '&:nth-last-of-type(-n+2)': { borderBottom: 'none' },
    '@media (max-width: 599.95px)': {
      '&:nth-last-of-type(2)': { borderBottom: '1px solid #F1F5F9' },
    },
    '@media (max-width: 899.95px) ': { flexDirection: 'row', alignItems: 'center', minHeight: '24px', padding: '0', gap: '8px', '&:nth-last-of-type(2)': { borderBottom: '1px solid #EEF1F5' }, '&:last-of-type': { borderBottom: 'none' } },
  },
  locLabel: {
    width: '66px',
    '@media (max-width: 599.95px)': { width: '50px', fontSize: '11.5px !important' },
    flexShrink: 0,
    fontSize: LABEL_SIZE,
    fontWeight: '600 !important',
    color: '#334155',
    whiteSpace: 'nowrap',
    '@media (max-width: 899.95px) ': { width: '104px', minWidth: '104px', fontSize: '12.5px !important', fontWeight: '600 !important', color: '#334155' },
  },
  sensorGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: '10px',
    width: '100%',
    '@media (max-width: 599.95px)': { columnGap: '10px' },
    '@media (max-width: 899.95px) ': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  sensorItem: {
    display: 'flex', alignItems: 'center', minHeight: '30px', padding: '3px 0',
    gap: '6px', minWidth: 0, borderBottom: '1px solid #EEF1F5',
    '&:nth-last-of-type(-n+2)': { borderBottom: 'none' },
    '@media (max-width: 899.95px) ': { flexDirection: 'row', alignItems: 'center', minHeight: '28px', padding: '1px 0', gap: '8px', '&:nth-last-of-type(2)': { borderBottom: '1px solid #EEF1F5' }, '&:last-of-type': { borderBottom: 'none' } },
  },
  sensorLabel: {
    display: 'inline-flex', alignItems: 'center', gap: '5px',
    width: '80px', minWidth: '80px', flexShrink: 0,
    '@media (max-width: 599.95px)': { width: '76px', minWidth: '76px', fontSize: '11.5px !important', gap: '4px' },
    fontSize: '11.5px !important', fontWeight: '600 !important', color: '#334155', whiteSpace: 'nowrap',
    '& svg': { fontSize: 14, color: '#64748B', flexShrink: 0 },
    '@media (max-width: 899.95px) ': { width: '104px', minWidth: '104px', fontSize: '11.5px !important', fontWeight: '600 !important', color: '#334155', gap: '6px', '& svg': { fontSize: 15 } },
  },
  sensorValue: {
    fontSize: '11.5px !important',
    '& > span': { whiteSpace: 'nowrap', overflowWrap: 'normal' },
  },
  dock: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    flex: '0 0 32px',
    gap: '4px',
    padding: '2px 0',
    '@media (max-width: 899.95px) ': { flex: '0 0 28px' },
    '@media (max-width: 599.95px)  ': { position: 'absolute', top: '3px', right: '4px', zIndex: 2, flex: 'none', flexDirection: 'row', gap: '2px', padding: 0 },
  },
  dockSpacer: { flex: '1 1 auto', '@media (max-width: 599.95px)': { display: 'none' } },
  pinBtn: {
    '@media (max-width: 599.95px)': { display: 'none' },
  },
  dockBtn: {
    width: '32px',
    height: '32px',
    minWidth: '32px',
    padding: 0,
    border: '1px solid #E3E8EE',
    borderRadius: '9px',
    backgroundColor: '#FFFFFF',
    color: '#64748B',
    '&:hover': {
      color: ACCENT,
      borderColor: ACCENT,
      backgroundColor: '#F8FAFC',
    },
    '@media (max-width: 899.95px) ': { width: '28px', height: '28px', minWidth: '28px' },
    '@media (max-width: 599.95px)  ': { border: 'none', backgroundColor: 'transparent' },
  },
  dockBtnActive: {
    color: ACCENT,
    borderColor: ACCENT,
  },
  eyeBtn: {
    display: 'inline-flex',
    width: '20px',
    height: '18px',
    padding: 0,
    marginLeft: '3px',
    verticalAlign: 'middle',
    border: '1px solid #E2E8F0',
    borderRadius: '5px',
    backgroundColor: '#FFFFFF',
    color: '#334155',
  },
  commandRowButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    minHeight: '31px',
    flexShrink: 0,
    padding: '3px 2px',
    backgroundColor: 'transparent',
    border: 0,
    borderBottom: '1px solid #F1F5F9',
    cursor: 'pointer',
    textAlign: 'left',
    touchAction: 'manipulation',
    '&:last-child': { borderBottom: 'none' },
    '&:hover': { backgroundColor: '#F8FAFC' },
  },
  customInput: {
    width: '100%',
    minHeight: '34px',
    padding: '6px 8px',
    fontSize: '16px !important',
    color: '#0F172A !important',
    backgroundColor: '#F8FAFC !important',
    border: '1px solid #CBD5E1 !important',
    borderRadius: '6px !important',
    outline: 'none !important',
    resize: 'none !important',
  },
  expiredAlertBox: {
    fontSize: '10px',
    fontWeight: '600 !important',
    color: '#C62828',
    margin: '2px 0',
    padding: '2px 6px',
    backgroundColor: '#FEF2F2',
    borderRadius: '6px',
    border: '1px solid #FCA5A5',
    textAlign: 'center',
    flexShrink: 0,
    textTransform: 'uppercase',
  },
  widgetsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    columnGap: '12px',
    rowGap: '2px',
    width: '100%',
    flexShrink: 0,
    marginTop: '12px',
    '@media (max-width: 720px)': {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    },
    '@media (max-width: 400px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  widgetTile: {
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '4px 8px',
    minHeight: '40px',
    minWidth: 0,
    borderRadius: '10px',
    cursor: 'pointer',
    userSelect: 'none',
    transition: 'background-color 0.15s ease',
    '&:hover': { backgroundColor: '#F5F8FA' },
    '&:focus-visible': { outline: `2px solid ${ACCENT}`, outlineOffset: -2 },
  },
  widgetCheckbox: {
    width: '18px',
    height: '18px',
    borderRadius: '4px',
    border: '1.5px solid #CBD5E1',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    color: '#FFFFFF',
    flexShrink: 0,
  },
  configGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '14px',
    flexShrink: 0,
    marginTop: '18px',
    paddingTop: '6px',
    '@media (max-width: 480px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
}));

const lookupDevice = (state, id) => {
  const sources = [
    state.devices?.items,
    state.devices?.byId,
    state.devices?.entities,
    state.session?.devices,
    state.objects?.items,
  ];
  for (const items of sources) {
    if (!items) continue;
    const found = Array.isArray(items)
      ? items.find((d) => d && String(d.id ?? d.deviceId) === String(id))
      : items[id] ?? items[String(id)] ??
        Object.values(items).find((d) => d && String(d.id ?? d.deviceId) === String(id));
    if (found) return found;
  }
  return undefined;
};

const StatusCard = ({
  deviceId,
  deviceData,
  position,
  expanded: expandedProp,
  onExpandedChange,
  onCommand,
  hideFab = false,
  pinned = false,
  onPinnedChange,
}) => {
  const dispatch = useDispatch();
  const { classes, cx } = useStyles();

  const [internalExpanded, setInternalExpanded] = useState(expandedProp ?? true);
  const isExpanded = typeof expandedProp === 'boolean' ? expandedProp : internalExpanded;

  const scrollContainerRef = useRef(null);
  const [rootEl, setRootEl] = useState(null);
  const commandTimeoutRef = useRef(null);

  const [sendingResume, setSendingResume] = useState(false);
  const [sendingStop, setSendingStop] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageOpen, setMessageOpen] = useState(false);
  const [smsText, setSmsText] = useState('');
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [defaultWidgetsChecked, setDefaultWidgetsChecked] = useState(false);
  const [enableWidgetsChecked, setEnableWidgetsChecked] = useState(true);
  const [toast, setToast] = useState(null);
  const [fetchedPosition, setFetchedPosition] = useState(null);
  const sharedPositions = useLivePositions();
  const [positionCheckedId, setPositionCheckedId] = useState(null);

  const currentUser = useSelector((state) => state.session?.user, shallowEqual);
  const [visibleCards, setVisibleCards] = useState(() =>
    readCardPrefs(currentUser?.attributes?.cardPreferences),
  );
  const [tempVisibleCards, setTempVisibleCards] = useState(visibleCards);
  const [cardOrder, setCardOrder] = useState(() => readCardOrder(currentUser?.attributes?.cardOrder));
  const [tempCardOrder, setTempCardOrder] = useState(cardOrder);
  const [playingCamera, setPlayingCamera] = useState(null);
  const orderOf = (id) => cardOrder.indexOf(id);

  const [fuelConfigs, setFuelConfigs] = useState(() =>
    readFuelConfigs(currentUser?.attributes?.fuelConfigs),
  );
  const [tempMainInitial, setTempMainInitial] = useState('');
  const [tempMainFinal, setTempMainFinal] = useState('');
  const [tempSubInitial, setTempSubInitial] = useState('');
  const [tempSubFinal, setTempSubFinal] = useState('');
  const [tempOdometerStart, setTempOdometerStart] = useState('');

  useEffect(() => {
    if (currentUser?.attributes?.cardPreferences) {
      const merged = readCardPrefs(currentUser.attributes.cardPreferences);
      setVisibleCards(merged);
    }
    if (currentUser?.attributes?.cardOrder) setCardOrder(readCardOrder(currentUser.attributes.cardOrder));
    if (currentUser?.attributes?.fuelConfigs) {
      const mergedFuel = readFuelConfigs(currentUser.attributes.fuelConfigs);
      setFuelConfigs(mergedFuel);
    }
  }, [currentUser?.attributes?.cardPreferences, currentUser?.attributes?.cardOrder, currentUser?.attributes?.fuelConfigs]);

  const impersonatedUserId =
    typeof window !== 'undefined' ? window.localStorage?.getItem(IMPERSONATED_USER_KEY) : null;

  const isAdminOrSuperAdmin = useMemo(() => {
    if (!currentUser || Boolean(impersonatedUserId)) return false;
    return Boolean(
      currentUser.administrator === true ||
        currentUser.admin === true ||
        currentUser.id === 1 ||
        currentUser.userLimit === -1 ||
        currentUser.attributes?.superAdmin === true ||
        currentUser.attributes?.admin === true ||
        currentUser.attributes?.role === 'admin' ||
        currentUser.attributes?.role === 'superadmin',
    );
  }, [currentUser, impersonatedUserId]);

  const storeDevice = useSelector((state) => lookupDevice(state, deviceId), shallowEqual);

  const storePosition = useSelector((state) => {
    const positions = state.session?.positions || state.positions?.items;
    if (!positions) return undefined;
    if (Array.isArray(positions)) {
      return positions.find((pos) => pos && String(pos.deviceId) === String(deviceId));
    }
    return positions[deviceId] ?? positions[String(deviceId)];
  }, shallowEqual);

  // Never leave the card blank: store lookup -> device passed by the page -> minimal stand-in
  // built from the position, so the card still renders for any unit that is on the map.
  const knownPosition = (position && String(position.deviceId) === String(deviceId) ? position : null) || storePosition;
  const device = useMemo(() => {
    const isFakeName = (n) => !n || /^Device\s*#?\d+$/i.test(String(n).trim()) || /^Unnamed/i.test(String(n).trim());
    const candidate = storeDevice || (deviceData && String(deviceData.id) === String(deviceId) ? deviceData : null);
    const real = candidate && !isFakeName(candidate.name) ? candidate : null;
    if (real?.name) {
      deviceNameCache.set(String(deviceId), real);
      return real;
    }
    const cached = deviceId != null ? deviceNameCache.get(String(deviceId)) : null;
    if (cached) return cached;
    // No real device yet: return undefined so skeleton shows instead of Device #id.
    return undefined;
  }, [storeDevice, deviceData, deviceId, knownPosition]);

  useEffect(() => {
    if (device || deviceId == null) return;
    // eslint-disable-next-line no-console
    console.warn('[StatusCard] not rendered: no device or position found for id', deviceId);
  }, [device, deviceId]);

  useEffect(() => {
    if (!deviceId || storePosition || position) {
      setFetchedPosition(null);
      return undefined;
    }
    let active = true;
    fetch(`/api/positions?deviceId=${encodeURIComponent(deviceId)}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const first = Array.isArray(data) ? data[0] : data;
        if (first && typeof first === 'object') setFetchedPosition(first);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setPositionCheckedId(String(deviceId));
      });
    return () => {
      active = false;
    };
  }, [deviceId, storePosition, position]);

  const rawDriversMap = useSelector((state) => state.drivers?.items || EMPTY_OBJ, shallowEqual);
  const allGeofencesMap = useSelector((state) => state.geofences?.items || EMPTY_OBJ, shallowEqual);
  const maintenancesMap = useSelector(
    (state) => state.maintenances?.items || EMPTY_OBJ,
    shallowEqual,
  );

  const geofencesMap = useMemo(() => {
    const own = {};
    const ownerId = effectiveUserId(currentUser);
    Object.entries(allGeofencesMap || {}).forEach(([key, g]) => {
      if (isOwnGeofence(g, ownerId)) own[key] = g;
    });
    return own;
  }, [allGeofencesMap, currentUser]);

  const driversList = useMemo(
    () => (Array.isArray(rawDriversMap) ? rawDriversMap : Object.values(rawDriversMap || {})),
    [rawDriversMap],
  );

  const { events: allDeviceEvents, loading: eventsLoading } = useDeviceEvents(deviceId, device);
  const deviceEvents = useMemo(
    () => (allDeviceEvents || []).filter((e) => !COMMAND_EVENT_TYPES.has(e?.type)),
    [allDeviceEvents],
  );
  const commandReplyEvents = useMemo(
    () => (allDeviceEvents || []).filter((e) => COMMAND_EVENT_TYPES.has(e?.type)),
    [allDeviceEvents],
  );

  useEffect(() => {
    ingestDeviceEvents(allDeviceEvents, deviceId);
  }, [allDeviceEvents, deviceId]);

  const eventGeofenceMap = useMemo(() => {
    const map = new Map();
    Object.values(geofencesMap || {}).forEach((g) => {
      if (g?.id != null) {
        map.set(Number(g.id), g);
        map.set(String(g.id), g);
      }
    });
    return map;
  }, [geofencesMap]);

  const showToast = useCallback((title, message, color = '#0F172A', duration = 3000) => {
    const id = Date.now();
    setToast({ id, title, message, color });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, duration);
  }, []);

  const selectedAtRef = useRef(getSyncedTimeMs());
  useEffect(() => {
    selectedAtRef.current = getSyncedTimeMs();
    setMessageOpen(false);
    setSmsText('');
  }, [deviceId]);

  useEffect(() => {
    if (typeof expandedProp === 'boolean') {
      setInternalExpanded(expandedProp);
    }
  }, [expandedProp]);

  useEffect(() => {
    return () => {
      if (commandTimeoutRef.current) clearTimeout(commandTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!commandReplyEvents.length) return;
    const seen = readSeenReplies();
    const fresh = [];

    commandReplyEvents.forEach((evt) => {
      if (evt?.id === undefined || evt?.id === null) return;
      const key = String(evt.id);
      if (seen.has(key)) return;
      seen.add(key);
      const time = safeParseTimestamp(eventTime(evt));
      if (
        evt.type === 'commandResult' &&
        time !== null &&
        time >= selectedAtRef.current - 2000
      ) {
        fresh.push(evt);
      }
    });

    writeSeenReplies(seen);

    if (fresh.length) {
      const last = fresh[fresh.length - 1];
      const reply =
        last.attributes?.result || last.attributes?.response || last.attributes?.data;
      showToast(
        'Command Response',
        reply ? String(reply) : 'Command response received',
        ACCENT,
        5000,
      );
    }
  }, [commandReplyEvents, showToast]);

  const [now, setNow] = useState(() => getSyncedTimeMs());
  useEffect(() => {
    const id = setInterval(() => {
      setNow(getSyncedTimeMs());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const livePosition = useMemo(() => {
    const sameDevice = (p) =>
      p && p.deviceId != null && String(p.deviceId) === String(deviceId);
    const shared = Array.isArray(sharedPositions)
      ? sharedPositions.find(sameDevice)
      : sharedPositions?.[deviceId] ?? sharedPositions?.[String(deviceId)];
    // Same live source as Objects list and marker: store/shared first.
    // Fetched snapshot is only a fallback, never overrides live speed/time.
    const current = [storePosition, shared, position, fetchedPosition].find(sameDevice);
    if (!current) return null;
    return {
      ...mergePositionFields(current),
      attributes: mergeAttributes(deviceId, current.attributes),
    };
  }, [deviceId, position, storePosition, fetchedPosition, sharedPositions]);

  const attrs = livePosition?.attributes || EMPTY_OBJ;
  useEffect(() => {
    const supply = readVehicleVoltage(attrs);
    if (supply !== null) rememberSupply(deviceId, supply);
  }, [deviceId, attrs]);

  const lat = toCoordNumber(livePosition?.latitude);
  const lng = toCoordNumber(livePosition?.longitude);

  const { address: unitAddress, parts: unitParts } = useUnitAddress(livePosition);

  const isUnitExpired = useMemo(() => {
    const expTimestamp = safeParseTimestamp(device?.expirationTime);
    return expTimestamp !== null && now > expTimestamp;
  }, [device?.expirationTime, now]);

  const evaluatedStatus = useMemo(
    () => evaluateLiveStatus(device, livePosition, now),
    [device, livePosition, now],
  );

  const stopInfo = useStopInfo(device, livePosition, 1000);

  const speedKph = evaluatedStatus.speedKph;
  const isConnected = !evaluatedStatus.isOffline;
  const isMoving = evaluatedStatus.status === 'moving';
  const isIdling = isConnected && !isMoving && isTrueFlag(attrs.ignition);

  const statusText = useMemo(() => {
    if (isUnitExpired || evaluatedStatus.status === 'expired') return 'EXPIRED';
    if (!isConnected || evaluatedStatus.status === 'offline') return 'OFFLINE';
    if (isMoving) return 'MOVING';
    return 'PARKED';
  }, [isUnitExpired, evaluatedStatus.status, isConnected, isMoving]);

  const ignitionText = useMemo(() => {
    const motion = isTrueFlag(attrs.motion);
    const ignition = isTrueFlag(attrs.ignition);
    // ON: moving, motion true, ignition true, or speed > 1 kph
    if (isMoving || motion || ignition || speedKph > 1) return 'ON';
    // OFF: motion false, ignition false and speed < 1 kph
    if (!motion && !ignition && speedKph < 1) return 'OFF';
    return ignition ? 'ON' : 'OFF';
  }, [isMoving, attrs.motion, attrs.ignition, speedKph]);

  const [backendSince, setBackendSince] = useState(() => stopSinceCache.get(String(deviceId)) || null);
  useEffect(() => {
    const cached = stopSinceCache.get(String(deviceId));
    if (cached) setBackendSince(cached);
    if (!deviceId) return undefined;
    let cancelled = false;
    const wantKind = isMoving ? 'moving' : 'parked';
    const apply = (since) => {
      if (cancelled || !since) return;
      const value = { kind: wantKind, since };
      stopSinceCache.set(String(deviceId), value);
      setBackendSince(value);
    };
    const to = new Date();
    // Events and positions in parallel, first real answer wins, no waiting dots.
    const fromE = new Date(to.getTime() - 7 * 86400000);
    fetch(`/api/reports/events?deviceId=${deviceId}&from=${fromE.toISOString()}&to=${to.toISOString()}&type=deviceStopped&type=deviceMoving`,
      { credentials: 'include', headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (!Array.isArray(list) || !list.length) return;
        const latest = [...list].sort((a, b) => new Date(b.eventTime || b.serverTime) - new Date(a.eventTime || a.serverTime))[0];
        if ((latest.type === 'deviceMoving' ? 'moving' : 'parked') === wantKind) {
          apply(new Date(latest.eventTime || latest.serverTime).getTime());
        }
      }).catch(() => {});
    const fromP = new Date(to.getTime() - 12 * 3600000);
    fetch(`/api/positions?deviceId=${deviceId}&from=${fromP.toISOString()}&to=${to.toISOString()}`,
      { credentials: 'include', headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : []))
      .then((positions) => {
        if (!Array.isArray(positions) || !positions.length) return;
        const sorted = [...positions].sort((a, b) => new Date(a.fixTime || a.deviceTime) - new Date(b.fixTime || b.deviceTime));
        const movingOf = (pos) => {
          const a = pos.attributes || {};
          return Number(pos.speed || 0) * 1.852 > 1 || a.motion === true || a.motion === 'true';
        };
        let since = new Date(sorted[sorted.length - 1].fixTime || sorted[sorted.length - 1].deviceTime).getTime();
        for (let i = sorted.length - 1; i >= 0; i -= 1) {
          if (movingOf(sorted[i]) !== isMoving) break;
          since = new Date(sorted[i].fixTime || sorted[i].deviceTime).getTime();
        }
        apply(since);
      }).catch(() => {});
    return () => { cancelled = true; };
  }, [deviceId, isMoving]);
  const backendDurationMs = backendSince && backendSince.kind === (isMoving ? 'moving' : 'parked')
    ? Math.max(0, now - backendSince.since) : null;
  const stateDuration = useMemo(() => {
    if (!deviceId || isUnitExpired) return { label: 'Stop dura', value: '-' };
    // Like reference video: moving resets to 0s, parked counts up
    if (isMoving) return { label: 'Stop dura', value: '0s' };
    if (backendDurationMs !== null) return { label: 'Stop dura', value: formatCustomDuration(backendDurationMs) };
    if (!stopInfo.durationMs) {
      const fixMs = safeParseTimestamp(livePosition?.fixTime || livePosition?.deviceTime);
      const instantMs = fixMs ? Math.max(1000, now - fixMs) : 1000;
      return { label: 'Stop dura', value: formatCustomDuration(instantMs) };
    }
    return { label: 'Stop dura', value: formatCustomDuration(stopInfo.durationMs) };
  }, [deviceId, isUnitExpired, backendDurationMs, isMoving, stopInfo.durationMs, stopInfo.verb, stopInfo.label, livePosition, now]);

  const durationMetrics = useMemo(() => {
    return {
      driveTime: stopInfo.kind === 'moving' ? formatCustomDuration(stopInfo.durationMs || 0) : '0s',
      stopTime: stopInfo.kind === 'parked' ? formatCustomDuration(stopInfo.durationMs || 0) : '0s',
    };
  }, [stopInfo.kind, stopInfo.durationMs]);

  const driverTag = attrs.driverUniqueId || attrs.card || attrs.rfid;
  const assignedDriverId = device?.attributes?.driverId || attrs.driverId;
  const driver = useMemo(() => {
    if (!driversList.length) return null;
    if (assignedDriverId) {
      const match = driversList.find(
        (d) => d && String(d.id) === String(assignedDriverId),
      );
      if (match) return match;
    }
    if (driverTag) {
      const match = driversList.find(
        (d) =>
          String(d?.uniqueId) === String(driverTag) ||
          String(d?.attributes?.rfid) === String(driverTag),
      );
      if (match) return match;
    }
    return null;
  }, [driversList, assignedDriverId, driverTag]);

  const driverDisplayName = useMemo(() => {
    if (driver?.name) return driver.name;
    if (driver?.attributes?.fullName) return driver.attributes.fullName;
    if (device?.attributes?.driverName) return device.attributes.driverName;
    return driverTag || '-';
  }, [driver, device?.attributes?.driverName, driverTag]);

  const currentGeofence = useMemo(() => {
    const geofenceIds =
      attrs.geofenceIds ||
      livePosition?.geofenceIds ||
      (attrs.geofenceId ? [attrs.geofenceId] : []) ||
      (livePosition?.geofenceId ? [livePosition.geofenceId] : []);
    const geofenceList = Array.isArray(geofenceIds)
      ? geofenceIds
      : [geofenceIds].filter(Boolean);
    if (geofenceList.length > 0) {
      const names = geofenceList
        .map((gId) => {
          const match =
            geofencesMap[gId] ||
            geofencesMap[String(gId)] ||
            geofencesMap[Number(gId)];
          return (
            match?.name ||
            (typeof gId === 'string' && Number.isNaN(Number(gId)) ? gId : null)
          );
        })
        .filter(Boolean);
      if (names.length > 0) return `Inside (${names.join(', ')})`;
    }
    if (attrs.geofenceName || livePosition?.geofenceName) {
      return `Inside (${attrs.geofenceName || livePosition.geofenceName})`;
    }
    if (attrs.geofenceStatus) return String(attrs.geofenceStatus);
    return 'Outside (None)';
  }, [
    attrs.geofenceIds,
    attrs.geofenceId,
    attrs.geofenceName,
    attrs.geofenceStatus,
    livePosition,
    geofencesMap,
  ]);

  const resolvedNetworkName = useMemo(() => {
    if (!isAdminOrSuperAdmin) return '-';
    const name =
      getNetworkName(storePosition, device) ||
      getNetworkName(livePosition, device) ||
      getNetworkName(position, device);
    return name && name !== '-' ? name : '-';
  }, [isAdminOrSuperAdmin, livePosition, storePosition, position, device]);

  const deviceFuelConfig = useMemo(() => {
    const serverCfg = device?.attributes?.fuelConfig || EMPTY_OBJ;
    const localCfg = deviceId != null ? fuelConfigs[String(deviceId)] || EMPTY_OBJ : EMPTY_OBJ;
    return { ...localCfg, ...serverCfg };
  }, [fuelConfigs, deviceId, device?.attributes?.fuelConfig]);

  const manualOdometerStartKm = parseOptionalNum(
    deviceFuelConfig.odometerStart ??
      device?.attributes?.odometerStart ??
      device?.attributes?.initialOdometer,
  );

  const sensorsLifetimeDistanceKm = useMemo(() => {
    const meters = pickNumber([attrs, livePosition, device?.attributes], ['totalDistance']);
    if (meters !== null) return meters / 1000;
    const fallback = pickNumber([attrs, livePosition], ['distance', 'tripDistance']);
    return fallback === null ? 0 : fallback > 10000 ? fallback / 1000 : fallback;
  }, [attrs, livePosition, device?.attributes]);

  const odoTrackerRef = useRef({
    deviceId: null,
    startKm: null,
    baseSensorKm: null,
    lastTickMs: null,
    extraKm: 0,
  });

  const realOdometerKm = useMemo(() => {
    const baseSensorKm = readOdometerKm(livePosition, attrs, device?.attributes);
    const ref = odoTrackerRef.current;

    if (ref.deviceId !== String(deviceId) || ref.startKm !== manualOdometerStartKm) {
      ref.deviceId = String(deviceId);
      ref.startKm = manualOdometerStartKm;
      ref.baseSensorKm = sensorsLifetimeDistanceKm;
      ref.lastTickMs = now;
      ref.extraKm = 0;
    }

    const deltaFromPacketsKm = Math.max(
      0,
      sensorsLifetimeDistanceKm - (ref.baseSensorKm ?? sensorsLifetimeDistanceKm),
    );

    if (manualOdometerStartKm !== null) {
      const savedBaseKm = parseOptionalNum(
        deviceFuelConfig.odometerBaseKm ?? device?.attributes?.odometerBaseKm,
      );
      if (savedBaseKm !== null) {
        return manualOdometerStartKm + Math.max(0, sensorsLifetimeDistanceKm - savedBaseKm);
      }
      return manualOdometerStartKm + deltaFromPacketsKm + ref.extraKm;
    }
    return baseSensorKm;
  }, [livePosition, attrs, device?.attributes, deviceId, manualOdometerStartKm, sensorsLifetimeDistanceKm, now]);

  const formattedOdometer = useMemo(() => {
    if (isUnitExpired || realOdometerKm === null) return '- Km';
    return `${realOdometerKm.toFixed(2)} Km`;
  }, [realOdometerKm, isUnitExpired]);

  const satellitesCountText = useMemo(
    () => (isUnitExpired ? '-' : readSatellites(attrs)),
    [isUnitExpired, attrs],
  );

  const formattedSensorsDistance = `${sensorsLifetimeDistanceKm.toFixed(2)} Km`;

  const fuelTrackerRef = useRef({
    deviceId: null,
    key: '',
    baseDistKm: 0,
    lastSensorMain: null,
    lastSensorSub: null,
    drainedMain: 0,
    drainedSub: 0,
    lastIdleMs: null,
    idleBurned: 0,
  });

  const fuelTelemetry = useMemo(() => {
    if (isUnitExpired) {
      return {
        mainRemaining: null,
        subRemaining: null,
        consumedLitres: null,
        drainedLitres: null,
      };
    }

    const sensorMain = pickNumber(attrs, MAIN_TANK_KEYS);
    const sensorSub = pickNumber(attrs, SUB_TANK_KEYS);
    const sensorUsed = pickNumber(attrs, FUEL_USED_KEYS);
    const sensorDrain = pickNumber(attrs, FUEL_DRAIN_KEYS);

    const mainInit = parseOptionalNum(deviceFuelConfig.mainInitial) ?? 0;
    const mainAdded = parseOptionalNum(deviceFuelConfig.mainFinal) ?? 0;
    const subInit = parseOptionalNum(deviceFuelConfig.subInitial) ?? 0;
    const subAdded = parseOptionalNum(deviceFuelConfig.subFinal) ?? 0;

    const hasMainConfig =
      (deviceFuelConfig.mainInitial !== undefined &&
        String(deviceFuelConfig.mainInitial).trim() !== '') ||
      (deviceFuelConfig.mainFinal !== undefined &&
        String(deviceFuelConfig.mainFinal).trim() !== '');
    const hasSubConfig =
      (deviceFuelConfig.subInitial !== undefined &&
        String(deviceFuelConfig.subInitial).trim() !== '') ||
      (deviceFuelConfig.subFinal !== undefined &&
        String(deviceFuelConfig.subFinal).trim() !== '');

    const configKey = `${mainInit}:${mainAdded}:${subInit}:${subAdded}:${deviceId}`;
    const ref = fuelTrackerRef.current;

    if (ref.deviceId !== String(deviceId) || ref.key !== configKey) {
      ref.deviceId = String(deviceId);
      ref.key = configKey;
      ref.baseDistKm = sensorsLifetimeDistanceKm;
      ref.lastSensorMain = sensorMain;
      ref.lastSensorSub = sensorSub;
      ref.drainedMain = 0;
      ref.drainedSub = 0;
      ref.lastIdleMs = isIdling ? now : null;
      ref.idleBurned = 0;
    }

    if (isIdling) {
      if (ref.lastIdleMs !== null) {
        const dtSec = Math.max(0, Math.min((now - ref.lastIdleMs) / 1000, 5));
        ref.idleBurned += (dtSec / 3600) * IDLE_BURN_L_PER_HR;
      }
      ref.lastIdleMs = now;
    } else {
      ref.lastIdleMs = null;
    }

    const movedDistanceKm = Math.max(0, sensorsLifetimeDistanceKm - ref.baseDistKm);
    const roadBurn = movedDistanceKm * ROAD_BURN_L_PER_KM;
    const totalCalculatedBurn = roadBurn + ref.idleBurned;

    const mainTotalStart = mainInit + mainAdded;
    const subTotalStart = subInit + subAdded;

    if (sensorMain !== null && ref.lastSensorMain !== null && sensorMain < ref.lastSensorMain) {
      const drop = ref.lastSensorMain - sensorMain;
      if (drop > 0.25) {
        ref.drainedMain += drop;
      }
    }
    if (sensorMain !== null) ref.lastSensorMain = sensorMain;

    if (sensorSub !== null && ref.lastSensorSub !== null && sensorSub < ref.lastSensorSub) {
      const drop = ref.lastSensorSub - sensorSub;
      if (drop > 0.25) {
        ref.drainedSub += drop;
      }
    }
    if (sensorSub !== null) ref.lastSensorSub = sensorSub;

    const mainRemaining = hasMainConfig
      ? Math.max(0, mainTotalStart - totalCalculatedBurn - ref.drainedMain)
      : sensorMain !== null
        ? Math.max(0, sensorMain - ref.drainedMain)
        : null;

    const subRemaining = hasSubConfig
      ? Math.max(0, subTotalStart - ref.drainedSub)
      : sensorSub !== null
        ? Math.max(0, sensorSub - ref.drainedSub)
        : null;

    const totalDrained =
      sensorDrain !== null
        ? sensorDrain
        : ref.drainedMain + ref.drainedSub > 0
          ? ref.drainedMain + ref.drainedSub
          : null;

    const consumedLitres =
      sensorUsed !== null
        ? sensorUsed
        : hasMainConfig || hasSubConfig || sensorMain !== null || sensorSub !== null
          ? totalCalculatedBurn + (totalDrained ?? 0)
          : null;

    return {
      mainRemaining,
      subRemaining,
      consumedLitres,
      drainedLitres: totalDrained,
    };
  }, [
    isUnitExpired,
    attrs,
    deviceFuelConfig,
    deviceId,
    isIdling,
    sensorsLifetimeDistanceKm,
    now,
  ]);

  const todayKm = useMemo(() => {
    if (isUnitExpired) return null;
    const raw = pickNumber([attrs, livePosition, device?.attributes], [
      'todayDistance',
      'dailyDistance',
    ]);
    if (raw === null) return null;
    return raw > 1000 ? raw / 1000 : raw;
  }, [isUnitExpired, attrs, livePosition, device?.attributes]);

  const yesterdayKm = useMemo(() => {
    if (isUnitExpired) return null;
    const raw = pickNumber([attrs, livePosition, device?.attributes], ['yesterdayDistance']);
    if (raw === null) return null;
    return raw > 1000 ? raw / 1000 : raw;
  }, [isUnitExpired, attrs, livePosition, device?.attributes]);

  const [dailySummary, setDailySummary] = useState(null);
  useEffect(() => {
    if (!deviceId) return undefined;
    let cancelled = false;
    const load = async () => {
      const nowDate = new Date();
      const startToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
      const startYesterday = new Date(startToday.getTime() - 86400000);
      const get = async (from, to) => {
        const r = await fetch(`/api/reports/summary?deviceId=${deviceId}&from=${from.toISOString()}&to=${to.toISOString()}`, { credentials: 'include', headers: { Accept: 'application/json' } });
        const list = r.ok ? await r.json() : [];
        return Array.isArray(list) ? list[0] : list;
      };
      try {
        const [today, yesterday] = await Promise.all([get(startToday, nowDate), get(startYesterday, startToday)]);
        if (!cancelled) setDailySummary({
          todayKm: today?.distance != null ? today.distance / 1000 : null,
          yesterdayKm: yesterday?.distance != null ? yesterday.distance / 1000 : null,
          drivingMs: today?.engineHours ?? null,
        });
      } catch {}
    };
    load();
    const midnight = new Date(); midnight.setHours(24, 0, 5, 0);
    const timer = setTimeout(load, Math.max(1000, midnight.getTime() - Date.now()));
    const interval = setInterval(load, 5 * 60000);
    return () => { cancelled = true; clearTimeout(timer); clearInterval(interval); };
  }, [deviceId]);

  const formattedTodayDistance =
    (dailySummary?.todayKm ?? todayKm) === null ? '- Km' : `${(dailySummary?.todayKm ?? todayKm).toFixed(2)} Km`;
  const formattedYesterdayDistance =
    (dailySummary?.yesterdayKm ?? yesterdayKm) === null ? '- Km' : `${(dailySummary?.yesterdayKm ?? yesterdayKm).toFixed(2)} Km`;

  const assignedMaintenanceItems = useMemo(() => {
    const list = Array.isArray(maintenancesMap)
      ? maintenancesMap
      : Object.values(maintenancesMap || {});
    const matchingRules = list.filter((m) => {
      if (!m) return false;
      const attachedDevIds = m.attributes?.deviceIds || EMPTY_ARR;
      return (
        attachedDevIds.length === 0 ||
        attachedDevIds.map(String).includes(String(deviceId))
      );
    });
    const curOdoMeters =
      realOdometerKm !== null
        ? realOdometerKm * 1000
        : Number(attrs.totalDistance || attrs.distance || 0);
    const curEngineHoursMs = Number(attrs.hours || attrs.engineHours || 0);

    return matchingRules.map((rule) => {
      const name = rule.name || 'Maintenance';
      const period = Number(rule.period || 0);
      const start = Number(rule.start || 0);
      let statusVal = 'Valid';
      if (
        (rule.type === 'serviceDate' || String(rule.type).endsWith('Time')) &&
        period > 0
      ) {
        const diffDays = Math.ceil((start + period - now) / (1000 * 60 * 60 * 24));
        statusVal =
          diffDays <= 0
            ? 'Expired'
            : diffDays <= 30
              ? `Due ${diffDays}d`
              : `${diffDays}d left`;
      } else if (rule.type === 'totalDistance' && period > 0) {
        const remKm = Math.round(
          (period - ((curOdoMeters - start) % period)) / 1000,
        );
        statusVal =
          remKm <= 0
            ? 'Overdue'
            : remKm <= 500
              ? `Due ${remKm}km`
              : `In ${remKm}km`;
      } else if (rule.type === 'hours' && period > 0) {
        const remHours = Math.round(
          (period - ((curEngineHoursMs - start) % period)) / 3600000,
        );
        statusVal =
          remHours <= 0
            ? 'Overdue'
            : remHours <= 25
              ? `Due ${remHours}h`
              : `In ${remHours}h`;
      }
      return { id: rule.id, name, statusText: statusVal };
    });
  }, [
    maintenancesMap,
    deviceId,
    realOdometerKm,
    attrs.totalDistance,
    attrs.distance,
    attrs.hours,
    attrs.engineHours,
    now,
  ]);

  // Spin while the lookup is running. On a new position the hook can keep the old address
  // but empty the location parts, so both have to be checked.
  const hasParts = ['road', 'area', 'city', 'district', 'province', 'country'].some((k) => unitParts?.[k]);
  const lookupPending =
    !isUnitExpired && lat !== null && lng !== null && (!unitAddress || !hasParts);
  const [lookupTimedOut, setLookupTimedOut] = useState(false);
  useEffect(() => {
    setLookupTimedOut(false);
    if (!lookupPending) return undefined;
    const timer = setTimeout(() => setLookupTimedOut(true), 8000);
    return () => clearTimeout(timer);
  }, [deviceId, lookupPending]);
  const waiting = lookupPending && !lookupTimedOut;

  // Keep the spinner up for at least 700ms so a fast answer does not just flicker.
  const [spinHold, setSpinHold] = useState(false);
  const spinStartRef = useRef(0);
  useEffect(() => {
    if (waiting) {
      spinStartRef.current = Date.now();
      setSpinHold(true);
      return undefined;
    }
    const left = Math.max(0, 700 - (Date.now() - spinStartRef.current));
    const timer = setTimeout(() => setSpinHold(false), left);
    return () => clearTimeout(timer);
  }, [waiting]);
  const addressLoading = waiting || spinHold;

  // While loading, keep this unit's last values (faded) instead of blanking them to "-".
  const lastPartsRef = useRef({ deviceId: null, parts: null });
  if (hasParts) lastPartsRef.current = { deviceId, parts: unitParts };
  const shownParts =
    !hasParts && addressLoading && lastPartsRef.current.deviceId === deviceId
      ? lastPartsRef.current.parts
      : unitParts;

  const locationBreakdown = useMemo(() => {
    const p = shownParts || EMPTY_OBJ;
    return {
      road: p.road || '',
      area: p.area || '',
      city: p.city || p.province || '',
      county: p.district || '',
      house: p.house || '',
      zip: p.postcode || '',
      province: p.province || '',
      country: p.country || '',
      fullAddress: unitAddress || 'Locating location…',
    };
  }, [unitAddress, shownParts]);

  useLayoutEffect(() => {
    if (!rootEl) return undefined;
    const root = document.documentElement;
    const announce = () => window.dispatchEvent(new Event('tracklink:statusbar-height'));
    const publish = () => {
      const host = rootEl.offsetParent;
      if (!host) return;
      // Height the card takes from the bottom of the map area (card + its bottom gap).
      // The map toolbars and the map scale stop above this line, so nothing sits under the card.
      const taken = `${Math.max(0, host.clientHeight - rootEl.offsetTop)}px`;
      root.style.setProperty('--tl-card-h', taken);
      root.style.setProperty('--tl-status-bar-h', taken);
      announce();
    };
    publish();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
    observer?.observe(rootEl);
    window.addEventListener('resize', publish);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', publish);
      root.style.removeProperty('--tl-card-h');
      root.style.removeProperty('--tl-status-bar-h');
      announce();
    };
  }, [rootEl]);

  const attachScroller = useCallback((node) => {
    const previous = scrollContainerRef.current;
    if (previous?.tlCleanup) previous.tlCleanup();
    scrollContainerRef.current = node;
    if (!node) return;
    node.scrollLeft = savedScrollLeft;
    const onScroll = () => {
      savedScrollLeft = node.scrollLeft;
    };
    const onWheel = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const body = e.target.closest?.('[data-card-body]');
      if (body && body.scrollHeight > body.clientHeight + 1) return;
      e.preventDefault();
      node.scrollLeft += e.deltaY;
    };
    node.addEventListener('scroll', onScroll, { passive: true });
    node.addEventListener('wheel', onWheel, { passive: false });
    const align = () => {
      if (!window.matchMedia('(max-width: 899.95px)').matches) return;
      const left = node.getBoundingClientRect().left;
      let offset = null;
      Array.from(node.children).forEach((child) => {
        const d = child.getBoundingClientRect().left - left;
        if (offset === null || Math.abs(d) < Math.abs(offset)) offset = d;
      });
      if (offset !== null && Math.abs(offset) > 1) node.scrollLeft += offset;
    };
    const frame = requestAnimationFrame(align);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(align) : null;
    observer?.observe(node);
    node.tlCleanup = () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      node.removeEventListener('scroll', onScroll);
      node.removeEventListener('wheel', onWheel);
    };
  }, []);

  const handleToggle = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const next = !isExpanded;
    setInternalExpanded(next);
    if (onExpandedChange) onExpandedChange(next);
  };

  const toggleTempCard = (id) => {
    setTempVisibleCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleDefaultWidgets = () => {
    const nextDefault = !defaultWidgetsChecked;
    setDefaultWidgetsChecked(nextDefault);
    if (nextDefault) {
      const defaults = {};
      ALL_CARDS.forEach((c) => {
        defaults[c.id] = true;
      });
      setTempVisibleCards(defaults);
      setEnableWidgetsChecked(true);
    }
  };

  const toggleEnableWidgets = () => {
    const nextEnabled = !enableWidgetsChecked;
    setEnableWidgetsChecked(nextEnabled);
    if (!nextEnabled) {
      const none = {};
      ALL_CARDS.forEach((c) => {
        none[c.id] = false;
      });
      setTempVisibleCards(none);
    } else {
      const hasAny = ALL_CARDS.some((c) => Boolean(tempVisibleCards[c.id]));
      if (!hasAny) {
        const all = {};
        ALL_CARDS.forEach((c) => {
          all[c.id] = true;
        });
        setTempVisibleCards(all);
      }
    }
  };

  const swapTempCard = (id, dir) => setTempCardOrder((prev) => {
    const i = prev.indexOf(id); const j = i + dir;
    if (i < 0 || j < 0 || j >= prev.length) return prev;
    const next = [...prev]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });
  const openFilter = () => {
    setTempVisibleCards(visibleCards);
    setTempCardOrder(cardOrder);
    setEnableWidgetsChecked(ALL_CARDS.some((c) => Boolean(visibleCards[c.id])));
    const cfg = deviceFuelConfig || EMPTY_OBJ;
    setTempMainInitial(cfg.mainInitial ?? '');
    setTempMainFinal(cfg.mainFinal ?? '');
    setTempSubInitial(cfg.subInitial ?? '');
    setTempSubFinal(cfg.subFinal ?? '');
    setTempOdometerStart(
      cfg.odometerStart ??
        device?.attributes?.odometerStart ??
        device?.attributes?.initialOdometer ??
        '',
    );
    setFilterOpen(true);
  };

  const handleSaveFilter = async () => {
    const next = { ...tempVisibleCards };
    const count = ALL_CARDS.filter((c) => next[c.id]).length;
    const updatedDeviceFuel = {
      mainInitial: tempMainInitial.trim(),
      mainFinal: tempMainFinal.trim(),
      subInitial: tempSubInitial.trim(),
      subFinal: tempSubFinal.trim(),
      odometerStart: tempOdometerStart.trim(),
      odometerBaseKm: tempOdometerStart.trim() ? String(sensorsLifetimeDistanceKm) : '',
    };
    const parsedOdoStart = parseOptionalNum(updatedDeviceFuel.odometerStart);
    const nextFuelConfigs = { ...fuelConfigs };
    if (deviceId != null) nextFuelConfigs[String(deviceId)] = updatedDeviceFuel;

    setSavingPreferences(true);
    try {
      // 1. this unit's fuel / odometer set-up -> saved on the unit in the backend
      if (device && device.id != null) {
        const devRes = await fetch(`/api/devices/${device.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            ...device,
            attributes: {
              ...(device.attributes || {}),
              fuelConfig: updatedDeviceFuel,
              ...(parsedOdoStart !== null
                ? { odometerStart: parsedOdoStart, odometerBaseKm: sensorsLifetimeDistanceKm }
                : {}),
            },
          }),
        });
        if (!devRes.ok) throw new Error('device save failed');
        dispatch({ type: 'devices/update', payload: [await devRes.json()] });
      }

      // 2. the widget choice -> saved on the user in the backend (same on phone, tablet and PC)
      if (currentUser?.id && !impersonatedUserId) {
        const response = await fetch(`/api/users/${currentUser.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            ...currentUser,
            attributes: {
              ...currentUser.attributes,
              cardPreferences: next,
              cardOrder: tempCardOrder,
              fuelConfigs: nextFuelConfigs,
            },
          }),
        });
        if (!response.ok) throw new Error('user save failed');
        dispatch({ type: 'session/updateUser', payload: await response.json() });
      }

      // only after the backend accepted it: update the screen and the local cache
      setVisibleCards(next);
      setCardOrder(tempCardOrder);
      writeStorageSafe('tl-status-card-order-v1', JSON.stringify(tempCardOrder));
      setFuelConfigs(nextFuelConfigs);
      writeStorageSafe(CARD_PREFS_LS_KEY, JSON.stringify(next));
      writeStorageSafe(FUEL_CONFIG_LS_KEY, JSON.stringify(nextFuelConfigs));
      showToast(
        'Saved',
        impersonatedUserId
          ? `Unit saved. Widgets (${count}/${ALL_CARDS.length}) kept on this browser while viewing as this user`
          : `Showing ${count} of ${ALL_CARDS.length} widgets`,
        '#008A1E',
        2500,
      );
      setFilterOpen(false);
    } catch {
      showToast('Not saved', 'The server did not accept the changes. Please try again.', '#D10000', 3500);
    } finally {
      setSavingPreferences(false);
    }
  };

  const handleSendCommand = async (commandType) => {
    if (isUnitExpired) return;
    if (typeof onCommand === 'function') {
      onCommand(commandType, deviceId);
      return;
    }
    if (commandType === 'engineResume') setSendingResume(true);
    if (commandType === 'engineStop') setSendingStop(true);
    try {
      const res = await fetch('/api/commands/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ deviceId, type: commandType }),
      });
      recordSentCommand(
        deviceId,
        commandType,
        commandType === 'engineStop' ? 'Engine stop' : 'Engine resume',
        {},
        res.ok,
      );
      showToast(
        res.ok ? 'Command Sent' : 'Command Failed',
        res.ok
          ? 'Command dispatched successfully'
          : 'Command failed to dispatch',
        res.ok ? '#008A1E' : '#D10000',
        4000,
      );
    } catch {
      showToast('Command Failed', 'Could not send command', '#D10000', 4000);
    } finally {
      if (commandTimeoutRef.current) clearTimeout(commandTimeoutRef.current);
      commandTimeoutRef.current = setTimeout(() => {
        setSendingResume(false);
        setSendingStop(false);
      }, 900);
    }
  };

  const handleSendMessage = async () => {
    if (isUnitExpired || !smsText.trim()) return;
    setSendingMessage(true);
    try {
      const trimmed = smsText.trim();
      const res = await fetch('/api/commands/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          deviceId,
          type: 'custom',
          attributes: { data: trimmed },
        }),
      });
      recordSentCommand(
        deviceId,
        'custom',
        trimmed,
        { data: trimmed },
        res.ok,
      );
      if (res.ok) {
        setSmsText('');
        setMessageOpen(false);
        showToast(
          'Message Sent',
          'Custom message sent successfully',
          '#008A1E',
          4000,
        );
      } else {
        showToast(
          'Send Failed',
          'Could not send custom message',
          '#D10000',
          4000,
        );
      }
    } catch {
      showToast(
        'Send Failed',
        'Could not send custom message',
        '#D10000',
        4000,
      );
    } finally {
      setSendingMessage(false);
    }
  };

  const handleOpenGoogleMaps = (e) => {
    if (e) e.stopPropagation();
    if (isUnitExpired || lat === null || lng === null) return;
    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  const waitingForPosition =
    Boolean(deviceId) && !livePosition && positionCheckedId !== String(deviceId);

  if ((!device || waitingForPosition) && isExpanded) {
    return (
      <div ref={setRootEl} className={classes.rootContainer} role="status" aria-busy="true" aria-label="Loading status">
        <div className={classes.panelPaper}>
          <div className={classes.mainRow}>
            <div className={classes.cardsScrollArea}>
              {[classes.identityCard, classes.sensorsCard, classes.locationCard].map((cardClass, i) => (
                <div key={i} className={cx(classes.card, cardClass)}>
                  <div className={classes.titleRow}>
                    <div className={classes.skeletonBone} style={{ width: 16, height: 16, borderRadius: 8 }} />
                    <div className={classes.skeletonBone} style={{ width: '42%', height: 11 }} />
                  </div>
                  <div className={classes.content} style={{ gap: 9, paddingTop: 10 }}>
                    {[72, 58, 80, 64, 52].map((w, j) => (
                      <div key={j} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        <div className={classes.skeletonBone} style={{ width: 78, height: 10 }} />
                        <div className={classes.skeletonBone} style={{ width: `${w - 28}%`, height: 10 }} />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (!device) return null;

  if (!isExpanded) {
    if (hideFab) return null;
    return (
      <div ref={setRootEl} className={cx(classes.rootContainer, classes.rootCollapsed)}>
        <Tooltip arrow placement="top" title="Expand status cards">
          <button
            type="button"
            className={classes.fab}
            onClick={handleToggle}
            aria-label="Expand status cards"
          >
            <FilterNoneIcon sx={{ fontSize: 19 }} />
          </button>
        </Tooltip>
      </div>
    );
  }

  const backupBatt = readBackupVoltage(attrs);

  return (
    <>
      {toast &&
        typeof document !== 'undefined' &&
        ReactDOM.createPortal(
          <Box
            sx={{
              position: 'fixed',
              top: 16,
              right: 16,
              zIndex: 10000,
              maxWidth: 340,
              backgroundColor: toast.color || '#0F172A',
              color: '#FFFFFF',
              px: 2,
              py: 1,
              borderRadius: '8px',
              fontSize: '12.5px',
              fontWeight: 500,
              boxShadow: '0 8px 20px rgba(15, 23, 42, 0.2)',
            }}
          >
            <Typography
              sx={{
                fontSize: '12px',
                fontWeight: 600,
                color: '#FFFFFF',
                lineHeight: 1.25,
              }}
            >
              {toast.title}
            </Typography>
            <Typography
              sx={{
                fontSize: '11.5px',
                color: 'rgba(255,255,255,0.92)',
                mt: '2px',
              }}
            >
              {toast.message}
            </Typography>
          </Box>,
          document.body,
        )}

      <div
        ref={setRootEl}
        className={classes.rootContainer}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={classes.panelPaper}>
          <div className={classes.mainRow}>
            <div className={classes.cardsScrollArea} ref={attachScroller}>
              {visibleCards.identity && (
                <div className={cx(classes.card, classes.identityCard)} style={{ order: orderOf('identity') }}>
                  <div className={classes.titleRow}>
                    <NavigationIcon
                      sx={{ fontSize: 16, color: ACCENT, flexShrink: 0, transform: 'rotate(45deg)' }}
                    />
                    <Typography
                      component="span"
                      noWrap
                      title={device.name || `Device #${deviceId}`}
                      sx={{
                        fontSize: `${TITLE_SIZE} !important`,
                        fontWeight: '600 !important',
                        flex: 1,
                      }}
                    >
                      {device.name || `Device #${deviceId}`}
                    </Typography>
                    <span
                      title={evaluatedStatus.label}
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        backgroundColor: evaluatedStatus.dot,
                        flexShrink: 0,
                      }}
                    />
                  </div>
                  <div className={classes.content} data-card-body>
                    {isUnitExpired && (
                      <div className={classes.expiredAlertBox}>Unit Expired</div>
                    )}
                    <div className={classes.row}>
                      <span className={cx(classes.label, classes.identityLabel)}>Address</span>
                      <span className={classes.value}>
                        <span className={classes.addressText}>
                          {isUnitExpired ? 'Unit Expired' : addressLoading ? (
                            <CircularProgress size={16} className={classes.spinner} aria-label="Loading address" />
                          ) : !unitAddress ? '-' : (() => {
                            // Keep last word + eye together, eye never drops below
                            const addr = String(locationBreakdown.fullAddress || '');
                            const cut = addr.lastIndexOf(' ');
                            return cut > 0 ? <>{addr.slice(0, cut + 1)}<span style={{ whiteSpace: 'nowrap' }}>{addr.slice(cut + 1)}</span></> : addr;
                          })()}
                          {!isUnitExpired && !addressLoading && lat !== null && lng !== null && (
                            <Tooltip arrow placement="top" title="View in Google Maps">
                              <IconButton
                                aria-label="View in Google Maps"
                                className={classes.eyeBtn}
                                onClick={handleOpenGoogleMaps}
                                size="small"
                              >
                                <VisibilityOutlinedIcon sx={{ fontSize: 12 }} />
                              </IconButton>
                            </Tooltip>
                          )}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={cx(classes.label, classes.identityLabel)}>Time</span>
                      <span
                        className={classes.value}
                        title={
                          isUnitExpired
                            ? 'Unit Expired'
                            : !evaluatedStatus.packetTimestamp
                              ? 'Offline'
                              : formatTimestamp(evaluatedStatus.packetTimestamp)
                        }
                      >
                        <span className={classes.valueText}>
                          {isUnitExpired
                            ? 'Unit Expired'
                            : !evaluatedStatus.packetTimestamp
                              ? 'Offline'
                              : formatTimestamp(evaluatedStatus.packetTimestamp)}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={cx(classes.label, classes.identityLabel)} title={stateDuration.label}>
                        {stateDuration.label}
                      </span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>{stateDuration.value}</span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={cx(classes.label, classes.identityLabel)}>Driver</span>
                      <span
                        className={classes.value}
                        title={driverDisplayName}
                      >
                        <span className={classes.valueText}>
                          {driverDisplayName}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {visibleCards.sensors && (
                <div className={cx(classes.card, classes.sensorsCard)} style={{ order: orderOf('sensors') }}>
                  <div className={classes.titleRow}>
                    <WifiTetheringIcon sx={{ color: ACCENT, fontSize: 16 }} />
                    <span>Sensors</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    <div className={classes.sensorGrid}>
                      {[
                        ['Speed', SpeedIcon, `${isUnitExpired ? 0 : speedKph} kph`],
                        ['Ignition', PowerSettingsNewIcon, ignitionText],
                        ['Distance', RouteIcon, formattedSensorsDistance],
                        ['Odometer', RouteIcon, formattedOdometer],
                        ['Satellites', SignalCellularAltIcon, satellitesCountText],
                        ['Status', SignalCellularAltIcon, statusText],
                      ].map(([name, Icon, text]) => (
                        <div key={name} className={classes.sensorItem}>
                          <span className={classes.sensorLabel}><Icon />{name}</span>
                          <span className={cx(classes.value, classes.sensorValue)}>
                            <span className={classes.valueText} style={name === 'Ignition' || name === 'Status' ? { fontWeight: 700, color: text === 'ON' || text === 'MOVING' ? '#16A34A' : text === 'PARKED' ? '#2563EB' : '#DC2626' } : undefined}>
                              {text}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {visibleCards.location_detail && (
                <div
                  className={cx(classes.card, classes.locationCard, addressLoading && classes.cardLoading)}
                  style={{ order: orderOf('location_detail') }}
                  aria-busy={addressLoading}
                >
                  <div className={classes.titleRow}>
                    <PlaceIcon sx={{ color: ACCENT, fontSize: 16 }} />
                    <span style={{ flex: 1 }}>Location</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    <div className={classes.locGrid}>
                      {[
                        ['City', locationBreakdown.city],
                        ['Country', locationBreakdown.country],
                        ['Road', locationBreakdown.road],
                        ['Area', locationBreakdown.area],
                        ['County', locationBreakdown.county],
                        ['House', locationBreakdown.house],
                        ['State', locationBreakdown.province],
                        ['Zip', locationBreakdown.zip],
                      ].map(([name, text]) => (
                        <div key={name} className={classes.locItem}>
                          <span className={classes.locLabel}>{name}</span>
                          <span className={classes.value} title={text}>
                            <span className={classes.valueText}>
                              {isUnitExpired ? '-' : text || '-'}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  {addressLoading && (
                    <span>
                      <CircularProgress size={18} className={classes.spinner} aria-label="Loading location" />
                    </span>
                  )}
                </div>
              )}

              {visibleCards.cameras && (
                <div className={classes.card} style={{ order: orderOf('cameras') }}>
                  <div className={classes.titleRow}>
                    <VideocamOutlinedIcon sx={{ color: ACCENT, fontSize: '16px' }} />
                    <span>Cameras</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    {(() => {
                      const devAttrs = device?.attributes || {};
                      const pickUrl = (...keys) => keys.map((k) => attrs[k] ?? devAttrs[k]).find((v) => typeof v === 'string' && v.trim());
                      const channels = [1, 2, 3, 4].map((n) => ({
                        n,
                        video: pickUrl(`camera${n}Url`, `channel${n}Url`, `video${n}`, ...(n === 1 ? ['videoUrl', 'cameraUrl', 'streamUrl', 'video', 'hlsUrl'] : [])),
                        audio: pickUrl(`audio${n}Url`, `channel${n}AudioUrl`, ...(n === 1 ? ['audioUrl', 'audio'] : [])),
                      })).filter((c) => c.video || c.audio);
                      if (!channels.length) return (
                        <div className={classes.row}><span className={classes.label}>Status</span>
                        <span className={classes.value}><span className={classes.valueText}>{String(attrs.cameraStatus ?? attrs.camera ?? 'No camera connected')}</span></span></div>
                      );
                      return channels.map((c) => {
                        const playing = playingCamera === c.n;
                        const isImage = c.video && /\.(mjpg|mjpeg)(\?|$)/i.test(c.video);
                        return (
                          <div key={c.n} style={{ padding: '4px 0', borderBottom: '1px solid #EEF1F5' }}>
                            <div className={classes.row} style={{ borderBottom: 'none' }}>
                              <span className={classes.label}>Channel {c.n}</span>
                              <span className={classes.value}>
                                <button type="button" onClick={() => setPlayingCamera(playing ? null : c.n)}
                                  style={{ border: 'none', background: ACCENT, color: '#fff', borderRadius: 6, padding: '3px 10px', fontSize: 12, cursor: 'pointer' }}>
                                  {playing ? '■ Stop' : '▶ Play live'}
                                </button>
                              </span>
                            </div>
                            {playing && c.video && !/^rtsp:/i.test(c.video) && (isImage
                              ? <img src={c.video} alt={`Camera ${c.n} live`} style={{ width: '100%', borderRadius: 8, display: 'block' }} />
                              : <video src={c.video} controls autoPlay playsInline style={{ width: '100%', borderRadius: 8, display: 'block', background: '#000' }} />)}
                            {playing && c.audio && <audio src={c.audio} controls autoPlay style={{ width: '100%', marginTop: 4 }} />}
                            {playing && c.video && /^rtsp:/i.test(c.video) && (
                              <div style={{ fontSize: 11.5, color: '#64748B', paddingTop: 3 }}>RTSP: browser needs HLS/WebRTC link from camera server to play here.</div>
                            )}
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              )}

              {visibleCards.gprs && (
                <div className={classes.card} style={{ order: orderOf('gprs') }}>
                  <div className={classes.titleRow}>
                    <ChevronRightIcon
                      sx={{
                        color: ACCENT,
                        fontSize: '17px',
                      }}
                    />
                    <span>GPRS command</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    {!messageOpen ? (
                      <>
                        <button
                          type="button"
                          className={classes.commandRowButton}
                          onClick={() => handleSendCommand('engineResume')}
                        >
                          <span className={classes.label}>Engine resume</span>
                          {sendingResume ? (
                            <CircularProgress
                              size={12}
                              sx={{ color: ACCENT }}
                            />
                          ) : (
                            <ChevronRightIcon
                              sx={{
                                color: ACCENT,
                                fontSize: '17px',
                              }}
                            />
                          )}
                        </button>
                        <button
                          type="button"
                          className={classes.commandRowButton}
                          onClick={() => handleSendCommand('engineStop')}
                        >
                          <span className={classes.label}>Engine stop</span>
                          {sendingStop ? (
                            <CircularProgress
                              size={12}
                              sx={{ color: ACCENT }}
                            />
                          ) : (
                            <ChevronRightIcon
                              sx={{
                                color: ACCENT,
                                fontSize: '17px',
                              }}
                            />
                          )}
                        </button>
                        <button
                          type="button"
                          className={classes.commandRowButton}
                          onClick={() => setMessageOpen(true)}
                        >
                          <span className={classes.label}>Custom cmd</span>
                          <ChevronRightIcon
                            sx={{
                              color: ACCENT,
                              fontSize: '17px',
                            }}
                          />
                        </button>
                      </>
                    ) : (
                      <Box
                        sx={{
                          flex: 1,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          gap: '4px',
                        }}
                      >
                        <textarea
                          className={classes.customInput}
                          rows={1}
                          placeholder="Enter command..."
                          value={smsText}
                          onChange={(e) => setSmsText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSendMessage();
                            }
                          }}
                          autoFocus
                        />
                        <Box
                          sx={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: '4px',
                          }}
                        >
                          <Button
                            size="small"
                            onClick={() => {
                              setMessageOpen(false);
                              setSmsText('');
                            }}
                            sx={{
                              textTransform: 'none',
                              fontSize: '11.5px',
                              py: 0.1,
                              px: 0.75,
                            }}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="small"
                            variant="contained"
                            disabled={sendingMessage || !smsText.trim()}
                            onClick={handleSendMessage}
                            startIcon={
                              sendingMessage ? (
                                <CircularProgress size={10} color="inherit" />
                              ) : (
                                <SendIcon sx={{ fontSize: '11.5px' }} />
                              )
                            }
                            sx={{
                              textTransform: 'none',
                              fontSize: '11.5px',
                              py: 0.1,
                              px: 1,
                              backgroundColor: `${ACCENT} !important`,
                              color: '#FFFFFF !important',
                              boxShadow: 'none',
                            }}
                          >
                            Send
                          </Button>
                        </Box>
                      </Box>
                    )}
                  </div>
                </div>
              )}

              {visibleCards.driver && (
                <div className={classes.card} style={{ order: orderOf('driver') }}>
                  <div className={classes.titleRow}>
                    <PersonOutlinedIcon
                      sx={{ color: ACCENT, fontSize: '16px' }}
                    />
                    <span>Driver</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    <div className={classes.row}>
                      <span className={classes.label}>Name</span>
                      <span
                        className={classes.value}
                        title={driverDisplayName}
                      >
                        <span className={classes.valueText}>
                          {driverDisplayName}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>RFID</span>
                      <span
                        className={classes.value}
                        title={
                          driver?.attributes?.rfid ||
                          driver?.uniqueId ||
                          driverTag ||
                          '-'
                        }
                      >
                        <span className={classes.valueText}>
                          {driver?.attributes?.rfid ||
                            driver?.uniqueId ||
                            driverTag ||
                            '-'}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Phone</span>
                      <span
                        className={classes.value}
                        title={driver?.attributes?.phone || driver?.phone || '-'}
                      >
                        <span className={classes.valueText}>
                          {driver?.attributes?.phone || driver?.phone || '-'}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Email</span>
                      <span
                        className={classes.value}
                        title={driver?.attributes?.email || driver?.email || '-'}
                      >
                        <span className={classes.valueText}>
                          {driver?.attributes?.email || driver?.email || '-'}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {visibleCards.gps && (
                <div className={classes.card} style={{ order: orderOf('gps') }}>
                  <div className={classes.titleRow}>
                    <SignalCellularAltIcon
                      sx={{
                        color: ACCENT,
                        fontSize: '16px',
                      }}
                    />
                    <span>Network</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    <div className={classes.row}>
                      <span className={classes.label}>Network</span>
                      <span
                        className={classes.value}
                        title={resolvedNetworkName}
                      >
                        <span className={classes.valueText}>
                          {resolvedNetworkName}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Satellites</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {readSatellites(attrs)}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>GSM Signal</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {(() => {
                            const signal = readSignalPercent(
                              attrs,
                              livePosition?.network,
                            );
                            return signal === null ? '-' : `${signal}%`;
                          })()}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Connection</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {isUnitExpired
                            ? 'Expired'
                            : isConnected
                              ? 'Online'
                              : 'Offline'}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {visibleCards.events && (
                <div className={classes.card} style={{ order: orderOf('events') }}>
                  <div className={classes.titleRow}>
                    <NotificationsActiveOutlinedIcon
                      sx={{
                        color: ACCENT,
                        fontSize: '16px',
                      }}
                    />
                    <span>
                      Recent events
                      {deviceEvents.length ? ` (${deviceEvents.length})` : ''}
                    </span>
                  </div>
                  <div className={classes.content} data-card-body>
                    {deviceEvents.length === 0 ? (
                      <div className={classes.row}>
                        <span className={classes.value}>
                          <span className={classes.valueText}>
                            {eventsLoading
                              ? 'Loading events...'
                              : 'No events in last 7 days'}
                          </span>
                        </span>
                      </div>
                    ) : (
                      [...deviceEvents].sort((a, b) => new Date(eventTime(b)) - new Date(eventTime(a))).slice(0, 6).map((evt) => {
                        const title = getEventTitle(evt, eventGeofenceMap);
                        return (
                          <div
                            key={evt.id}
                            className={classes.row}
                            style={{
                              cursor: evt.synthetic ? 'default' : 'pointer',
                            }}
                            title={title}
                            onClick={() => {
                              if (evt.synthetic) return;
                              window.dispatchEvent(
                                new CustomEvent('tracklink:focusAlert', {
                                  detail: { event: evt },
                                }),
                              );
                            }}
                          >
                            <span
                              style={{
                                width: 7,
                                height: 7,
                                borderRadius: '50%',
                                backgroundColor: eventColor(evt.type),
                                flexShrink: 0,
                              }}
                            />
                            <span className={classes.value}>
                              <span className={classes.valueText}>{title}</span>
                            </span>
                            <span
                              style={{
                                fontSize: '10.5px',
                                color: '#64748B',
                                flexShrink: 0,
                              }}
                            >
                              {formatEventWhen(eventTime(evt))}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {visibleCards.security && (
                <div className={classes.card} style={{ order: orderOf('security') }}>
                  <div className={classes.titleRow}>
                    <SecurityIcon
                      sx={{
                        color: ACCENT,
                        fontSize: '16px',
                      }}
                    />
                    <span>Security</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    <div className={classes.row}>
                      <span className={classes.label}>Geofence</span>
                      <span
                        className={classes.value}
                        title={currentGeofence}
                      >
                        <span className={classes.valueText}>
                          {currentGeofence}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Doors</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {readDoorState(attrs)}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Immobilizer</span>
                      <span
                        className={classes.value}
                        style={{
                          color: (attrs.blocked || attrs.immobilizer || attrs.engineBlocked || attrs.relay === false || attrs.relay === 0) ? '#D10000' : '#008A1E',
                          fontWeight: '600 !important',
                        }}
                      >
                        <span className={classes.valueText}>
                          {(attrs.blocked || attrs.immobilizer || attrs.engineBlocked || attrs.lock || attrs.relay === false || attrs.relay === 0)
                            ? 'OFF'
                            : 'ON'}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {visibleCards.temperature && (
                <div className={classes.card} style={{ order: orderOf('temperature') }}>
                  <div className={classes.titleRow}>
                    <ThermostatIcon
                      sx={{
                        color: ACCENT,
                        fontSize: '16px',
                      }}
                    />
                    <span>Temperature</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    <div className={classes.row}>
                      <span className={classes.label}>Coolant</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formatTemp(pickTemp(attrs, COOLANT_KEYS, ['io115']) ?? pickTempByPattern(attrs, /coolant|engine.*temp|temp.*engine/i))}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Device</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formatTemp(pickTemp(attrs, DEVICE_TEMP_KEYS) ?? pickTempByPattern(attrs, /device.*temp|internal.*temp|pcb.*temp|battery.*temp/i))}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Cargo 1</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formatTemp(pickTemp(attrs, CARGO1_KEYS, ['io72']) ?? pickTempByPattern(attrs, /cargo.?1|temp.?1|dallas.?1|ble.?1.*temp/i))}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Cargo 2</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formatTemp(pickTemp(attrs, CARGO2_KEYS, ['io73']) ?? pickTempByPattern(attrs, /cargo.?2|temp.?2|dallas.?2|ble.?2.*temp/i))}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {visibleCards.maintenance && (
                <div className={classes.card} style={{ order: orderOf('maintenance') }}>
                  <div className={classes.titleRow}>
                    <BuildIcon
                      sx={{
                        color: ACCENT,
                        fontSize: '16px',
                      }}
                    />
                    <span>Services</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    <div className={classes.row}>
                      <span className={classes.label}>Odometer</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formattedOdometer}
                        </span>
                      </span>
                    </div>
                    {assignedMaintenanceItems.length > 0 ? (
                      assignedMaintenanceItems.slice(0, 3).map((item) => (
                        <div key={item.id} className={classes.row}>
                          <span className={classes.label} title={item.name}>
                            {item.name}
                          </span>
                          <span className={classes.value}>
                            <span className={classes.valueText}>
                              {item.statusText}
                            </span>
                          </span>
                        </div>
                      ))
                    ) : (
                      <>
                        <div className={classes.row}>
                          <span className={classes.label}>Service</span>
                          <span className={classes.value}>
                            <span className={classes.valueText}>Valid</span>
                          </span>
                        </div>
                        <div className={classes.row}>
                          <span className={classes.label}>Insurance</span>
                          <span className={classes.value}>
                            <span className={classes.valueText}>Valid</span>
                          </span>
                        </div>
                        <div className={classes.row}>
                          <span className={classes.label}>Road Tax</span>
                          <span className={classes.value}>
                            <span className={classes.valueText}>Valid</span>
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {visibleCards.summary && (
                <div className={classes.card} style={{ order: orderOf('summary') }}>
                  <div className={classes.titleRow}>
                    <SummarizeIcon
                      sx={{
                        color: ACCENT,
                        fontSize: '16px',
                      }}
                    />
                    <span>Daily stats</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    <div className={classes.row}>
                      <span className={classes.label}>Dist. today</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formattedTodayDistance}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Dist. yesterday</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formattedYesterdayDistance}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Driving</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {durationMetrics.driveTime}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Stop dura</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {durationMetrics.stopTime}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {visibleCards.power && (
                <div className={classes.card} style={{ order: orderOf('power') }}>
                  <div className={classes.titleRow}>
                    <WifiTetheringIcon
                      sx={{
                        color: ACCENT,
                        fontSize: '16px',
                      }}
                    />
                    <span>Power</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    <div className={classes.row}>
                      <span className={classes.label}>Vehicle Batt</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formatVehicleSupply(attrs, getLastSupply(deviceId))}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Device Batt</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formatVolts(backupBatt.volts, backupBatt.estimated)}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Power Cut</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {isPowerCut(attrs) ? 'Yes' : 'No'}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {visibleCards.fuel && (
                <div className={classes.card} style={{ order: orderOf('fuel') }}>
                  <div className={classes.titleRow}>
                    <EvStationIcon
                      sx={{
                        color: ACCENT,
                        fontSize: '16px',
                      }}
                    />
                    <span>Fuel</span>
                  </div>
                  <div className={classes.content} data-card-body>
                    <div className={classes.row}>
                      <span className={classes.label}>Main Tank</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formatLitres(fuelTelemetry.mainRemaining)}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Sub Tank</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formatLitres(fuelTelemetry.subRemaining)}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Used</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formatLitres(fuelTelemetry.consumedLitres)}
                        </span>
                      </span>
                    </div>
                    <div className={classes.row}>
                      <span className={classes.label}>Drained</span>
                      <span className={classes.value}>
                        <span className={classes.valueText}>
                          {formatLitres(fuelTelemetry.drainedLitres)}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}


            </div>

            <div className={classes.dock}>
              <Tooltip arrow placement="left" title="Collapse panel">
                <IconButton
                  aria-label="Collapse panel"
                  className={classes.dockBtn}
                  onClick={handleToggle}
                  size="small"
                >
                  <ExpandMoreIcon sx={{ fontSize: '18px' }} />
                </IconButton>
              </Tooltip>
              <span className={classes.dockSpacer} />
              <Tooltip arrow placement="left" title="Widgets & settings">
                <IconButton
                  aria-label="Choose status cards"
                  className={classes.dockBtn}
                  onClick={openFilter}
                  size="small"
                >
                  <SettingsIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            </div>
          </div>
        </div>
      </div>

      <FormDialog
        open={filterOpen}
        title="Widgets"
        icon={<SettingsIcon sx={{ fontSize: 20 }} />}
        container={() => document.fullscreenElement || document.body}
        onClose={() => setFilterOpen(false)}
        onSubmit={handleSaveFilter}
        submitting={savingPreferences}
        plain
      >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <Box
              onClick={toggleDefaultWidgets}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                cursor: 'pointer',
                userSelect: 'none',
                width: 'fit-content',
              }}
            >
              <span
                className={classes.widgetCheckbox}
                style={
                  defaultWidgetsChecked
                    ? { backgroundColor: ACCENT, borderColor: ACCENT }
                    : undefined
                }
              >
                {defaultWidgetsChecked && <CheckRoundedIcon sx={{ fontSize: 13 }} />}
              </span>
              <Typography sx={{ fontSize: '13px', fontWeight: 500, color: '#334155' }}>
                Default Widgets
              </Typography>
            </Box>

            <Box
              onClick={toggleEnableWidgets}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                cursor: 'pointer',
                userSelect: 'none',
                width: 'fit-content',
              }}
            >
              <span
                className={classes.widgetCheckbox}
                style={
                  enableWidgetsChecked
                    ? { backgroundColor: ACCENT, borderColor: ACCENT }
                    : undefined
                }
              >
                {enableWidgetsChecked && <CheckRoundedIcon sx={{ fontSize: 13 }} />}
              </span>
              <Typography sx={{ fontSize: '13px', fontWeight: 500, color: '#334155' }}>
                Enable widgets
              </Typography>
            </Box>
          </Box>

          <div className={classes.widgetsGrid}>
            {tempCardOrder.map((id) => ALL_CARDS.find((x) => x.id === id)).filter(Boolean).map((c) => {
              const checked = Boolean(tempVisibleCards[c.id]);
              const CardIcon = CARD_ICONS[c.id] || FilterNoneIcon;
              return (
                <div
                  key={c.id}
                  role="checkbox"
                  aria-checked={checked}
                  tabIndex={0}
                  className={classes.widgetTile}
                  style={checked ? { backgroundColor: `color-mix(in srgb, ${ACCENT} 8%, #FFFFFF)` } : undefined}
                  onClick={() => toggleTempCard(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleTempCard(c.id);
                    }
                  }}
                >
                  <span
                    className={classes.widgetCheckbox}
                    style={
                      checked
                        ? { backgroundColor: ACCENT, borderColor: ACCENT }
                        : undefined
                    }
                  >
                    {checked && <CheckRoundedIcon sx={{ fontSize: 13 }} />}
                  </span>
                  <CardIcon
                    sx={{ fontSize: 18, color: checked ? ACCENT : '#94A3B8', flexShrink: 0 }}
                  />
                  <Typography noWrap sx={{ flex: 1, fontSize: '13px', fontWeight: checked ? 600 : 500, color: '#334155' }}>
                    {c.label}
                  </Typography>
                  <span style={{ display: 'inline-flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
                    <IconButton size="small" aria-label={`Move ${c.label} up`} onClick={() => swapTempCard(c.id, -1)} sx={{ p: '3px', color: '#64748B' }}><ArrowUpwardIcon sx={{ fontSize: 14 }} /></IconButton>
                    <IconButton size="small" aria-label={`Move ${c.label} down`} onClick={() => swapTempCard(c.id, 1)} sx={{ p: '3px', color: '#64748B' }}><ArrowDownwardIcon sx={{ fontSize: 14 }} /></IconButton>
                  </span>
                </div>
              );
            })}
          </div>

          <div className={classes.configGrid}>
            <FormInput
              type="number"
              label="Main Tank Initial (L)"
              placeholder="e.g. 50"
              value={tempMainInitial}
              onChange={setTempMainInitial}
              slotProps={{ htmlInput: { step: 'any' } }}
            />
            <FormInput
              type="number"
              label="Main Tank Final Added (L)"
              placeholder="e.g. 30"
              value={tempMainFinal}
              onChange={setTempMainFinal}
              slotProps={{ htmlInput: { step: 'any' } }}
            />
            <FormInput
              type="number"
              label="Sub Tank Initial (L)"
              placeholder="e.g. 20"
              value={tempSubInitial}
              onChange={setTempSubInitial}
              slotProps={{ htmlInput: { step: 'any' } }}
            />
            <FormInput
              type="number"
              label="Sub Tank Final Added (L)"
              placeholder="e.g. 15"
              value={tempSubFinal}
              onChange={setTempSubFinal}
              slotProps={{ htmlInput: { step: 'any' } }}
            />
            <FormInput
              type="number"
              label="Odometer Start (Km)"
              placeholder="e.g. 12450.5"
              value={tempOdometerStart}
              onChange={setTempOdometerStart}
              slotProps={{ htmlInput: { step: 'any' } }}
            />
          </div>
      </FormDialog>
    </>
  );
};

export default memo(StatusCard);