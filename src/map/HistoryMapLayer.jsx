import { useEffect, useMemo, useRef, useState } from 'react';
import { useMap } from './MapView';
import { loadMarkerLibrary } from './googleMaps';
import { buildEventMatcher, humanizeType, openEventPopup, setHistoryState, useHistoryState } from './historyStore';
import { fetchGoogleAddress, nearestKnownAddress } from './address/googleAddress';

const ROUTE = '#2563EB';
const ROUTE_DONE = '#1D4ED8';
const ARROW = '#DC2626';
const REPLAY = '#10B981';
const HIGHLIGHT_MS = 120;

const hasCoords = (p) => p != null && Number.isFinite(Number(p.latitude)) && Number.isFinite(Number(p.longitude))
  && !(Number(p.latitude) === 0 && Number(p.longitude) === 0);
const toLatLng = (p) => ({ lat: Number(p.latitude), lng: Number(p.longitude) });
const rad = (d) => (d * Math.PI) / 180;

const distanceM = (a, b) => {
  const dLat = rad(b.lat - a.lat); const dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(s));
};
const bearing = (a, b) => {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return (Math.atan2(y, x) * 180) / Math.PI;
};

const directionArrows = (points) => {
  if (points.length < 2) return [];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += distanceM(points[i - 1], points[i]);
  const spacing = Math.min(220, Math.max(110, total / 70 || 110));
  const headingAt = (i) => {
    let j = i + 1;
    while (j < points.length - 1 && distanceM(points[i], points[j]) < 20) j += 1;
    if (j < points.length && distanceM(points[i], points[j]) >= 5) return bearing(points[i], points[j]);
    let k = i - 1;
    while (k > 0 && distanceM(points[k], points[i]) < 20) k -= 1;
    return bearing(points[k], points[i]);
  };
  const out = []; let since = spacing * 0.6;
  for (let i = 1; i < points.length - 1 && out.length < 100; i += 1) {
    since += distanceM(points[i - 1], points[i]);
    if (since >= spacing) { out.push({ pos: points[i], index: i, rotation: headingAt(i) }); since = 0; }
  }
  return out;
};

const timeOf = (p) => new Date(p?.fixTime || p?.deviceTime || p?.serverTime).getTime();
const isStopped = (p) => (p?.attributes?.motion != null ? !p.attributes.motion : Number(p?.speed || 0) < 2);
const fmtDuration = (ms) => {
  const mins = Math.max(0, Math.round(ms / 60000));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60); const m = mins % 60;
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`;
};
const buildSegments = (positions) => {
  const out = []; if (!positions.length) return out;
  let start = 0; let parked = isStopped(positions[0]);
  const push = (end) => {
    const a = positions[start]; const b = positions[end];
    out.push({ parked, startIndex: start, endIndex: end,
      startTime: a.fixTime || a.serverTime, endTime: b.fixTime || b.serverTime,
      durationMs: Math.max(0, timeOf(b) - timeOf(a)) });
  };
  positions.forEach((pt, i) => { const st = isStopped(pt); if (i && st !== parked) { push(i - 1); start = i; parked = st; } });
  push(positions.length - 1);
  return out;
};
const segmentEvent = (seg) => ({
  type: seg.parked ? 'Parked Started' : 'Moving Started',
  eventTime: seg.startTime, endTime: seg.endTime,
  durationText: `${fmtDuration(seg.durationMs)} ${seg.parked ? 'parked' : 'moving'}`,
});

const bestAddress = (point) =>
  (point?.address || point?.attributes?.address || '').trim()
  || (hasCoords(point) ? nearestKnownAddress(Number(point.latitude), Number(point.longitude), 5000) : '');

const openPopupWithAddress = async (ev, point, deviceName) => {
  if (!hasCoords(point)) return;
  const initial = bestAddress(point);
  openEventPopup({ ...ev, address: initial }, point, deviceName);
  if (!(point?.address || point?.attributes?.address)) {
    const resolved = await fetchGoogleAddress(Number(point.latitude), Number(point.longitude), undefined, { priority: 30 });
    if (resolved && resolved !== initial) {
      openEventPopup({ ...ev, address: resolved }, point, deviceName);
    }
  }
};

const eventStyle = (type = '') => {
  const t = String(type).toLowerCase();
  if (t.includes('ignitionon')) return { color: '#16A34A', label: 'I' };
  if (t.includes('ignitionoff')) return { color: '#DC2626', label: 'I' };
  if (t.includes('overspeed') || t.includes('alarm')) return { color: '#DC2626', label: '!' };
  if (t.includes('geofence')) return { color: '#7C3AED', label: 'G' };
  if (t.includes('stopped') || t.includes('stop')) return { color: '#F59E0B', label: 'P' };
  if (t.includes('moving')) return { color: '#2563EB', label: 'D' };
  if (t.includes('online')) return { color: '#16A34A', label: '●' };
  if (t.includes('offline') || t.includes('unknown')) return { color: '#64748B', label: '●' };
  return { color: '#0FA9B5', label: '!' };
};
const dot = (g, color, scale) => ({ path: g.SymbolPath.CIRCLE, scale, fillColor: color, fillOpacity: 1, strokeColor: '#FFFFFF', strokeWeight: 2 });
const cardHeight = () => Math.min(196, Math.max(164, window.innerHeight * 0.26));

const isVisible = (map, pos) => {
  const g = window.google?.maps; const bounds = map.getBounds?.(); const proj = map.getProjection?.();
  if (!g || !bounds || !proj) return true;
  const scale = 2 ** map.getZoom();
  const sw = proj.fromLatLngToPoint(bounds.getSouthWest()); const ne = proj.fromLatLngToPoint(bounds.getNorthEast());
  const pt = proj.fromLatLngToPoint(new g.LatLng(pos.lat, pos.lng));
  const x = (pt.x - sw.x) * scale; const y = (pt.y - ne.y) * scale;
  const w = (ne.x - sw.x) * scale; const h = (sw.y - ne.y) * scale;
  const panel = document.getElementById('history-panel');
  const left = panel ? Math.max(24, panel.getBoundingClientRect().right - map.getDiv().getBoundingClientRect().left + 16) : 24;
  return x >= left && x <= w - 80 && y >= 24 && y <= h - cardHeight() - 40;
};

const fitRoute = (map, points) => {
  const g = window.google?.maps; if (!g || !points.length) return;
  if (points.length === 1) { map.setCenter(points[0]); map.setZoom(16); return; }
  const bounds = new g.LatLngBounds(); points.forEach((p) => bounds.extend(p));
  const panel = document.getElementById('history-panel');
  const left = panel ? Math.max(48, panel.getBoundingClientRect().right - map.getDiv().getBoundingClientRect().left + 32) : 48;
  map.fitBounds(bounds, { top: 60, right: 90, bottom: cardHeight() + 70, left });
  g.event.addListenerOnce(map, 'idle', () => { if (map.getZoom() > 18) map.setZoom(18); });
};

export default function HistoryMapLayer() {
  const { map } = useMap() || {};
  const { positions, stops, events, index, deviceName } = useHistoryState();
  const MarkerRef = useRef(null);
  const replayRef = useRef(null);
  const highlightRef = useRef(null);
  const highlightTimerRef = useRef(null);
  const highlightAtRef = useRef(0);
  const fittedForRef = useRef(null);
  const [ready, setReady] = useState(false);

  const valid = useMemo(() => positions.filter(hasCoords), [positions]);
  const points = useMemo(() => valid.map(toLatLng), [valid]);
  // position -> its index in `valid`, so replay never has to scan the whole route.
  const validIndexOf = useMemo(() => {
    const m = new Map();
    valid.forEach((p, i) => m.set(p, i));
    return m;
  }, [valid]);
  const current = hasCoords(positions[index]) ? positions[index] : valid[0];
  const currentValidIndex = current ? (validIndexOf.get(current) ?? -1) : -1;

  useEffect(() => {
    let cancelled = false;
    loadMarkerLibrary().then((lib) => {
      if (cancelled) return;
      MarkerRef.current = lib?.Marker || window.google?.maps?.Marker || null;
      setReady(Boolean(MarkerRef.current));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const g = window.google?.maps; const Marker = MarkerRef.current;
    if (!map || !g || !ready || !Marker || !points.length) return undefined;
    const items = [];
    items.push(new g.Polyline({ map, path: points, strokeColor: '#FFFFFF', strokeOpacity: 0.95, strokeWeight: 6, clickable: false, zIndex: 19 }));
    const line = new g.Polyline({ map, path: points, strokeColor: ROUTE, strokeOpacity: 1, strokeWeight: 4, clickable: true, zIndex: 20 });
    items.push(line);
    const segments = buildSegments(positions);
    const segmentAt = (posIndex) => segments.find((seg) => posIndex >= seg.startIndex && posIndex <= seg.endIndex);
    const showPoint = (validIndex) => {
      const point = valid[validIndex];
      if (!point) return;
      const posIndex = positions.indexOf(point);
      setHistoryState({ index: posIndex });
      const seg = segmentAt(posIndex);
      openPopupWithAddress(seg ? segmentEvent(seg) : { type: 'Moving Started', eventTime: point.fixTime || point.serverTime }, point, deviceName);
    };
    line.addListener('click', (e) => {
      if (!e?.latLng) return;
      const click = { lat: e.latLng.lat(), lng: e.latLng.lng() };
      let best = 0; let bestD = Infinity;
      points.forEach((pt, i) => { const d = distanceM(click, pt); if (d < bestD) { bestD = d; best = i; } });
      showPoint(best);
    });

    directionArrows(points).forEach(({ pos, index: arrowIndex, rotation }) => {
      const point = valid[arrowIndex];
      const m = new Marker({
        map, position: pos, clickable: true, cursor: 'pointer', zIndex: 25,
        title: point ? new Date(point.fixTime || point.serverTime).toLocaleString() : 'History point',
        icon: { path: g.SymbolPath.FORWARD_CLOSED_ARROW, scale: 3.2, rotation, fillColor: ARROW, fillOpacity: 1, strokeColor: '#FFFFFF', strokeWeight: 1.4, anchor: new g.Point(0, 2.6) },
      });
      m.addListener('click', () => showPoint(arrowIndex));
      items.push(m);
    });

    const labelled = (p, color, text, title) => new Marker({
      map, position: toLatLng(p), icon: dot(g, color, 11), zIndex: 30, title,
      label: { text, color: '#FFFFFF', fontSize: '11px', fontWeight: '700' }, clickable: true, cursor: 'pointer',
    });
    const startMarker = labelled(valid[0], '#16A34A', 'A', 'Start');
    startMarker.addListener('click', () => showPoint(0));
    items.push(startMarker);
    if (valid.length > 1) {
      const endMarker = labelled(valid[valid.length - 1], '#DC2626', 'B', 'End');
      endMarker.addListener('click', () => showPoint(valid.length - 1));
      items.push(endMarker);
    }

    segments.forEach((seg) => {
      if (seg.durationMs < 60000) return;
      const point = positions[seg.startIndex];
      if (!hasCoords(point)) return;
      const m = new Marker({
        map, position: toLatLng(point), zIndex: 45, cursor: 'pointer',
        icon: dot(g, seg.parked ? '#F59E0B' : '#16A34A', 10),
        label: { text: seg.parked ? 'P' : 'D', color: '#FFFFFF', fontSize: '11px', fontWeight: '700' },
        title: `${seg.parked ? 'Parked started' : 'Moving started'} · ${fmtDuration(seg.durationMs)}`,
      });
      m.addListener('click', () => { setHistoryState({ index: seg.startIndex }); openPopupWithAddress(segmentEvent(seg), point, deviceName); });
      items.push(m);
    });

    stops.forEach((stop) => {
      if (!hasCoords(stop)) return;
      const m = new Marker({ map, position: toLatLng(stop), icon: dot(g, '#F59E0B', 9), zIndex: 40, cursor: 'pointer', title: `Stop · ${Math.round((stop.duration || 0) / 60000)} min`, label: { text: 'P', color: '#FFFFFF', fontSize: '10px', fontWeight: '700' } });
      m.addListener('click', () => openPopupWithAddress({ type: 'Parked Started', eventTime: stop.startTime, endTime: stop.endTime, durationText: `${fmtDuration(stop.duration || 0)} parked` }, stop, deviceName));
      items.push(m);
    });

    const match = buildEventMatcher(positions);
    const seenAtPoint = new Map();
    events.forEach((ev) => {
      const pointIndex = match(ev);
      const point = positions[pointIndex];
      if (!hasCoords(point)) return;
      const style = eventStyle(ev.type);
      const key = `${point.latitude},${point.longitude}`;
      const n = seenAtPoint.get(key) || 0;
      seenAtPoint.set(key, n + 1);
      const base = toLatLng(point);
      const position = n ? { lat: base.lat + 0.00012 * Math.sin(n * 2.4), lng: base.lng + 0.00012 * Math.cos(n * 2.4) } : base;
      const when = new Date(ev.eventTime || ev.serverTime).toLocaleString();
      const m = new Marker({
        map, position, icon: dot(g, style.color, 9), zIndex: 60, cursor: 'pointer',
        title: `${String(ev.type||'').toLowerCase().includes('moving') ? 'Moving started' : String(ev.type||'').toLowerCase().includes('stopped') ? 'Parked started' : humanizeType(ev.type)} · ${when}`,
        label: { text: style.label, color: '#FFFFFF', fontSize: '10px', fontWeight: '700' },
      });
      m.addListener('click', () => {
        setHistoryState({ index: pointIndex });
        const t = String(ev.type || '').toLowerCase();
        const seg = segmentAt(pointIndex);
        if (seg && (t.includes('moving') || t.includes('stopped'))) openPopupWithAddress({ ...ev, ...segmentEvent(seg) }, point, deviceName);
        else openPopupWithAddress(ev, point, deviceName);
      });
      items.push(m);
    });
    return () => items.forEach((i) => { i.setMap(null); window.google?.maps?.event?.clearInstanceListeners?.(i); });
  }, [map, ready, points, valid, stops, events, positions, deviceName]);

  useEffect(() => {
    if (!map || !points.length || fittedForRef.current === positions) return;
    fittedForRef.current = positions;
    fitRoute(map, points);
  }, [map, points, positions]);

  useEffect(() => {
    const g = window.google?.maps; const Marker = MarkerRef.current;
    if (!map || !g || !ready || !Marker || !current) return;
    const pos = toLatLng(current);
    const next = points[currentValidIndex + 1]; const prev = points[currentValidIndex - 1];
    const rotation = next ? bearing(pos, next) : prev ? bearing(prev, pos) : Number(current.course) || 0;

    // The replay arrow moves on every step (cheap).
    const icon = { path: g.SymbolPath.FORWARD_CLOSED_ARROW, scale: 6, rotation, fillColor: REPLAY, fillOpacity: 1, strokeColor: '#FFFFFF', strokeWeight: 2 };
    if (!replayRef.current) replayRef.current = new Marker({ map, position: pos, icon, zIndex: 100, clickable: false });
    else { replayRef.current.setPosition(pos); replayRef.current.setIcon(icon); replayRef.current.setMap(map); }

    // The blue "done" line copies thousands of points, so it is updated at most a few times a second.
    if (!highlightRef.current) highlightRef.current = new g.Polyline({ map, strokeColor: ROUTE_DONE, strokeOpacity: 1, strokeWeight: 5, clickable: false, zIndex: 21 });
    highlightRef.current.setMap(map);
    const upTo = currentValidIndex + 1;
    const draw = () => {
      highlightTimerRef.current = null;
      highlightAtRef.current = Date.now();
      highlightRef.current?.setPath(points.slice(0, upTo));
    };
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    const since = Date.now() - highlightAtRef.current;
    if (since >= HIGHLIGHT_MS) draw();
    else highlightTimerRef.current = setTimeout(draw, HIGHLIGHT_MS - since);

    if (!isVisible(map, pos)) map.panTo(pos);
  }, [map, ready, current, currentValidIndex, points]);

  useEffect(() => () => {
    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    [replayRef, highlightRef].forEach((r) => { r.current?.setMap(null); r.current = null; });
  }, []);

  return null;
}