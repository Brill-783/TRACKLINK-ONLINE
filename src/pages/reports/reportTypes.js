import { reportFormat as f } from './format';
import { buildDocument, openDocument, themeAccent } from './reportDocument';

const C = {
  start: ['Start', (r) => f.date(r.startTime)], end: ['End', (r) => f.date(r.endTime)],
  dur: ['Duration', (r) => f.duration(r.duration)], dist: ['Distance', (r) => f.km(r.distance)],
  from: ['Point A', (r) => f.text(r.startAddress || r.address)], to: ['Point B', (r) => f.text(r.endAddress)],
  avg: ['Average speed', (r) => f.speed(r.averageSpeed)], max: ['Max speed', (r) => f.speed(r.maxSpeed)],
  hours: ['Engine hours', (r) => f.hours(r.engineHours)], fuel: ['Fuel used', (r) => f.num(r.spentFuel)],
  odo1: ['Start odometer', (r) => f.km(r.startOdometer)], odo2: ['End odometer', (r) => f.km(r.endOdometer)],
  time: ['Time', (r) => f.date(r.eventTime || r.fixTime)], speed: ['Speed', (r) => f.speed(r.speed)],
  addr: ['Address', (r) => f.text(r.address)], lat: ['Latitude', (r) => r.latitude ?? '-'], lng: ['Longitude', (r) => r.longitude ?? '-'],
  event: ['Event', (r) => f.text(r.type)], fence: ['Geofence', (r, x) => x.fences[r.geofenceId] || '-'],
  state: ['State', (r) => (r.startAddress !== undefined || r.averageSpeed !== undefined ? 'Drive' : 'Stop')],
  driver: ['Driver', (r) => f.text(r.driverName)], level: ['Fuel level', (r) => r.attributes?.fuel ?? r.attributes?.fuelLevel ?? '-'],
  temp: ['Temperature', (r) => r.attributes?.temp1 ?? '-'], status: ['Status', (r) => f.text(r.status)],
  seen: ['Last update', (r) => f.date(r.lastUpdate)],
};

const over = (r, o) => r.speed * 1.852 > o.limit(r.deviceId);
const only = (...types) => (r) => types.includes(r.type);
const GEO = only('geofenceEnter', 'geofenceExit');
const SUMMARY = { kind: 'summary', src: ['summary'], cols: 'dist avg max hours fuel odo1 odo2' };
const TRIPS = { kind: 'trips', src: ['trips'], cols: 'start end from to dist dur avg max' };
const BOTH = { kind: 'activity', src: ['trips', 'stops'], cols: 'state start end dur from to dist' };
const STOPS = { kind: 'stops', src: ['stops'], cols: 'start end dur addr hours' };
const ROUTE = { kind: 'route', src: ['route'], cols: 'time speed addr lat lng' };
const EVENTS = { kind: 'events', src: ['events'], cols: 'time event fence' };
const DAILY = { kind: 'daily', src: ['summary'], daily: true, cols: 'start dist hours fuel odo1 odo2' };
const TRAVEL = { ...TRIPS, kind: 'travel', cols: 'start from end to dist dur driver' };
const OVER = { ...ROUTE, kind: 'speed', keep: over };
const INOUT = { ...EVENTS, keep: GEO };

const GROUPS = [
  [SUMMARY, 'General information|General information (Shift time)|General information (merged)|General information (merged) custom|General information (merged) custom 2|General information (merged) custom 3|General information (merged) custom 4|General information (merged) custom 5'],
  [BOTH, 'Drives and stops|Drives and stops / Merged'],
  [{ ...BOTH, cols: `${BOTH.cols} driver` }, 'Drives and stops / Drivers'],
  [{ ...BOTH, cols: 'state start end dur dist' }, 'Drives and Stops simplified report'],
  [TRIPS, 'Drive time'], [STOPS, 'Stops|Stops (Filter)'], [TRAVEL, 'Travel sheet|Travel sheet custom'],
  [OVER, 'Overspeed'], [OVER, 'Over speeding – records of specific vehicle'],
  [ROUTE, 'Speed report'], [{ ...ROUTE, keep: (r, o) => r.speed > 0 && !over(r, o) }, 'Underspeed'],
  [INOUT, 'Geofences|Geofence in/out'], [{ ...EVENTS, keep: only('geofenceExit') }, 'Geofence out'],
  [EVENTS, 'Events'], [{ ...ROUTE, kind: 'sensor', cols: 'time level speed addr' }, 'Fuel level'],
  [{ ...EVENTS, keep: only('deviceFuelIncrease') }, 'Fuel fillings'], [{ ...EVENTS, keep: only('deviceFuelDrop') }, 'Fuel thefts'],
  [{ ...ROUTE, kind: 'sensor', cols: 'time temp addr' }, 'Temperature'],
  [ROUTE, 'Object history'], [{ ...ROUTE, cols: 'time speed addr' }, 'Object history / Simplified'],
  [{ ...SUMMARY, kind: 'odometer', cols: 'odo1 odo2 dist' }, 'Odometer'], [DAILY, 'Odometer daily|Engine hours Daily'],
  [{ ...EVENTS, keep: only('ignitionOn', 'ignitionOff') }, 'Ignition ON/OFF'],
  [{ kind: 'status', src: ['devices'], cols: 'status seen', keep: (r) => r.status === 'offline' }, 'Offline objects'],
  [{ kind: 'status', src: ['positions'], cols: 'time speed addr lat lng' }, 'Last location'],
  [TRIPS, 'Routes'], [{ ...TRIPS, cols: `${TRIPS.cols} fuel` }, 'Routes with summary'],
  [{ ...DAILY, cols: 'start dist' }, 'Driver daily distance'],

];
export const TYPES = GROUPS.flatMap(([def, names]) => names.split('|').map((name) => ({ value: name, label: name, def })));
export const typeOf = (value) => TYPES.find((t) => t.value === value) || TYPES[0];

export const getJson = async (url) => {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
};
const places = new Map();
// Fills blank addresses from the server geocoder, or shows the coordinates
async function fillPlaces(rows) {
  const jobs = rows.flatMap((r) => [['startAddress', r.startLat, r.startLon], ['endAddress', r.endLat, r.endLon], ['address', r.latitude, r.longitude]]
    .filter(([key, lat, lon]) => !r[key] && lat != null && lon != null).map((job) => [r, ...job]));
  const spot = (lat, lon) => `${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`;
  const wanted = new Map(jobs.map(([, , lat, lon]) => [spot(lat, lon), [lat, lon]]));
  const fresh = [...wanted].filter(([key]) => !places.has(key)).slice(0, 50);
  for (let i = 0; i < fresh.length; i += 10) {
    await Promise.all(fresh.slice(i, i + 10).map(async ([key, [lat, lon]]) => {
      const res = await fetch(`/api/server/geocode?latitude=${lat}&longitude=${lon}`).catch(() => null);
      const place = res?.ok ? (await res.text()).trim() : '';
      if (place) places.set(key, place);
    }));
  }
  jobs.forEach(([r, key, lat, lon]) => {
    r[key] = places.get(spot(lat, lon)) || `${Number(lat).toFixed(5)}, ${Number(lon).toFixed(5)}`;
  });
}

export async function generate(report, devices, win) {
  const { def, label } = typeOf(report.type);
  if (!def) throw new Error(`${label} is not connected to data yet`);
  const from = report.from ? new Date(report.from) : new Date(new Date().setHours(0, 0, 0, 0));
  const to = report.to ? new Date(report.to) : new Date();
  const q = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  report.deviceIds.forEach((id) => q.append('deviceId', id));
  if (def.daily) q.append('daily', 'true');
  const fetchSource = async (src) => {
    if (src === 'devices') return devices.map((d) => ({ ...d, deviceId: d.id }));
    if (src === 'positions') return getJson('/api/positions');
    return getJson(`/api/reports/${src}?${q}${src === 'events' ? '&type=allEvents' : ''}`);
  };
  // Each vehicle's own speed limit (stored in knots), otherwise 80 km/h
  const limitFor = (id) => {
    const knots = Number(devices.find((x) => x.id === id)?.attributes?.speedLimit);
    return knots > 0 ? Math.round(knots * 1.852) : 80;
  };
  const options = { limit: limitFor };
  const stamp = (r) => r.startTime || r.eventTime || r.fixTime;
  const inShift = (r) => {
    if (!stamp(r) || def.src[0] === 'summary') return true;
    const d = new Date(stamp(r));
    const hm = d.toTimeString().slice(0, 5);
    return (!report.days?.length || report.days.includes(d.getDay())) && (!report.timeFrom || hm >= report.timeFrom) && (!report.timeTo || hm <= report.timeTo);
  };
  const extras = Promise.all([getJson('/api/geofences').catch(() => []), getJson('/api/session').catch(() => ({}))]);
  let rows = (await Promise.all(def.src.map(fetchSource))).flat()
    .filter((r) => report.deviceIds.includes(r.deviceId) && inShift(r) && (!def.keep || def.keep(r, options)))
    .filter((r) => !(report.minStop && def.src.includes('stops') && r.averageSpeed === undefined && r.duration < report.minStop * 60000))
    .filter((r) => !(report.skipBlank && def.src[0] === 'summary' && !r.distance && !r.engineHours))
    .sort((a, b) => new Date(stamp(a) || 0) - new Date(stamp(b) || 0));
  await fillPlaces(rows);
  const [zones, { email: user }] = await extras;

  const fences = Object.fromEntries(zones.map((g) => [g.id, g.name]));
  const cols = def.cols.split(' ').map((k) => C[k]);
  const groups = report.deviceIds.map((id) => {
    const d = devices.find((x) => x.id === id) || { name: id };
    return {
      name: d.name,
      limit: limitFor(id),
      raw: rows.filter((r) => r.deviceId === id),
      body: rows.filter((r) => r.deviceId === id).map((r) => cols.map(([, value]) => value(r, { fences }))),
    };
  }).filter((g) => g.body.length || !report.skipBlank);
  if (!groups.some((g) => g.body.length)) throw new Error('No data for this period');
  const head = cols.map(([name]) => name);
  const keys = def.cols.split(' ');
  if (report.format !== 'XLS') {
    const html = buildDocument({ title: report.title || label, subtitle: label, period: `${from.toLocaleString('en-GB')} to ${to.toLocaleString('en-GB')}`, head, keys, groups, kind: def.kind, user, accent: themeAccent() });
    openDocument(win, html, report.format === 'PDF');
    return;
  }
  const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@](?=\D)/, "'$&").replace(/"/g, '""')}"`;
  const lines = [['Device', ...head], ...groups.flatMap((g) => g.body.map((b) => [g.name, ...b]))];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\uFEFF${lines.map((l) => l.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
  a.download = `${(report.title || label).replace(/[^\w-]+/g, '-')}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
