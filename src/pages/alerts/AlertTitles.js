export const ALERT_TYPES = [
  'Overspeed',
  'Stop duration',
  'Offline duration',
  'Move duration',
  'Ignition duration',
  'Idle duration',
  'Ignition ON/OFF',
  'Start of movement',
  'Geofence In',
  'Geofence Out',
  'Geofence In/Out',
  'Device offline',
  'Low battery',
  'Fuel (Fill/Theft)',
];

const clean = (v) => String(v || '').trim().toLowerCase().replace(/[\s_-]+/g, ' ');

const SERVER_TITLES = {
  deviceoverspeed: 'Overspeed',
  overspeed: 'Overspeed',
  devicestopped: 'Stop duration',
  deviceoffline: 'Device offline',
  deviceonline: 'Device online',
  devicemoving: 'Start of movement',
  ignitionon: 'Ignition ON',
  ignitionoff: 'Ignition OFF',
  geofenceenter: 'Geofence In',
  'zone in': 'Geofence In',
  'yard enter': 'Geofence In',
  geofenceexit: 'Geofence Out',
  'zone out': 'Geofence Out',
  'yard exit': 'Geofence Out',
  lowbattery: 'Low battery',
  'low battery': 'Low battery',
  fuelleak: 'Fuel (Fill/Theft)',
  fueldrop: 'Fuel (Fill/Theft)',
  fuelincrease: 'Fuel (Fill/Theft)',
  sos: 'SOS',
};

const patternTitle = (v) => {
  const s = clean(v);
  if (!s) return '';
  if (/overspeed|speed limit|speeding/.test(s)) return 'Overspeed';
  if (/stop duration|stopped duration|parking duration/.test(s)) return 'Stop duration';
  if (/offline duration/.test(s)) return 'Offline duration';
  if (/move duration|moving duration|movement duration/.test(s)) return 'Move duration';
  if (/ignition duration/.test(s)) return 'Ignition duration';
  if (/idle duration|idling duration/.test(s)) return 'Idle duration';
  if (/geofence|zone|yard/.test(s) && /out|exit|leave|left/.test(s)) return 'Geofence Out';
  if (/geofence|zone|yard/.test(s) && /in|enter|entered/.test(s)) return 'Geofence In';
  if (/geofence|zone|yard/.test(s)) return 'Geofence In/Out';
  if (/ignition/.test(s) && /off/.test(s)) return 'Ignition OFF';
  if (/ignition/.test(s) && /on/.test(s)) return 'Ignition ON';
  if (/ignition/.test(s)) return 'Ignition ON/OFF';
  if (/offline|not reporting|no signal/.test(s)) return 'Device offline';
  if (/low battery|battery low/.test(s)) return 'Low battery';
  if (/fuel/.test(s)) return 'Fuel (Fill/Theft)';
  if (/idle|idling/.test(s)) return 'Idle duration';
  if (/stop|stopped|parking|parked/.test(s)) return 'Stop duration';
  if (/start of movement|started moving|move|moving|movement/.test(s)) return 'Start of movement';
  if (/\bsos\b|panic/.test(s)) return 'SOS';
  return '';
};

export const alertTitle = (setupType, serverType, alarm) => {
  const setup = ALERT_TYPES.find((t) => clean(t) === clean(setupType)) || patternTitle(setupType);
  const happened =
    SERVER_TITLES[clean(serverType)] ||
    SERVER_TITLES[clean(alarm)] ||
    patternTitle(serverType) ||
    patternTitle(alarm);
  if (setup === 'Geofence In/Out') return happened && happened !== 'Geofence In/Out' ? happened : setup;
  if (setup === 'Ignition ON/OFF') return happened && happened !== 'Ignition ON/OFF' ? happened : setup;
  if (setup) return setup;
  return happened || 'Alert';
};

export const savedAlertTitle = (savedName, setupType, serverType, alarm) => {
  const name = String(savedName || '').trim();
  const isServerCode = /^[a-z]+([A-Z][a-z]+)+$/.test(name) || SERVER_TITLES[clean(name)];
  if (name && !isServerCode) return name;
  return alertTitle(setupType || name, serverType, alarm);
};

export default alertTitle;
