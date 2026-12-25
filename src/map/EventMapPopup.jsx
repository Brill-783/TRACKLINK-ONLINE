import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMap } from './MapView';
import { fetchGoogleAddress } from './address/googleAddress';
import { useUnitAddress } from './address/useUnitAddress';

const FONT = 'var(--tl-font-sans, Inter, Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif)';
const INK = '#1E293B';
const LABEL = '#334155';
const VALUE = '#1E293B';
const DIVIDER = '#E9ECF0';
const BORDER = '#E4E8EC';
const ARROW = 'var(--tl-btn-accent, var(--tl-accent, #20aab2))';
const LINK = 'var(--tl-btn-accent, var(--tl-accent, #20aab2))';
const pad = (n) => String(n).padStart(2, '0');
const fmtTime = (v) => {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const hasCoords = (x) => x && x.latitude != null && x.longitude != null
  && Number.isFinite(Number(x.latitude)) && Number.isFinite(Number(x.longitude))
  && !(Number(x.latitude) === 0 && Number(x.longitude) === 0);

const formatEventTitle = (item) => {
  const raw = String(item?.typeLabel || item?.eventType || item?.type || 'Alert').trim();
  const lower = raw.toLowerCase();
  if (lower.includes('park') || lower.includes('stop')) return 'Parked';
  if (lower.includes('mov')) return 'Moving';
  return raw || 'Alert';
};

const getJson = (url) =>
  fetch(url, { credentials: 'include', headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []);

const posStore = () => (window.__TL_EVENT_POS__ = window.__TL_EVENT_POS__ || new Map());
const inflight = new Map();

const ensurePositions = (ids) => {
  const store = posStore();
  const missing = [...new Set(ids.map(String))].filter((id) => id && id !== 'undefined' && id !== 'null' && !store.has(id) && !inflight.has(id));
  if (!missing.length) return Promise.all(ids.map((id) => inflight.get(String(id))).filter(Boolean));
  const req = getJson(`/api/positions?${missing.map((id) => `id=${encodeURIComponent(id)}`).join('&')}`)
    .then((list) => (Array.isArray(list) ? list : []))
    .then((list) => {
      list.forEach((p) => { store.set(String(p.id), p); });
      missing.forEach((id) => inflight.delete(id));
      return list;
    });
  missing.forEach((id) => inflight.set(id, req));
  return req;
};

const timeDone = new Map();
const timePending = new Map();
const timeKey = (deviceId, eventTime) => {
  const t = new Date(eventTime).getTime();
  if (deviceId == null || !Number.isFinite(t)) return null;
  return `${deviceId}|${Math.floor(t / 10000)}`;
};

const positionAtTime = (deviceId, eventTime) => {
  const key = timeKey(deviceId, eventTime);
  if (!key) return Promise.resolve(null);
  if (timeDone.has(key)) return Promise.resolve(timeDone.get(key));
  if (!timePending.has(key)) {
    const t = new Date(eventTime).getTime();
    const from = new Date(t - 180000).toISOString();
    const to = new Date(t + 90000).toISOString();
    timePending.set(key, getJson(`/api/positions?deviceId=${encodeURIComponent(deviceId)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .then((list) => {
        let best = null;
        let bestDiff = Infinity;
        (Array.isArray(list) ? list : []).forEach((p) => {
          if (!hasCoords(p)) return;
          const diff = Math.abs(new Date(p.fixTime || p.deviceTime || p.serverTime).getTime() - t);
          if (diff < bestDiff) { best = p; bestDiff = diff; }
        });
        if (best) timeDone.set(key, best);
        timePending.delete(key);
        return best;
      }));
  }
  return timePending.get(key);
};

const withPosition = (item, pos) => ({
  ...item,
  latitude: pos.latitude,
  longitude: pos.longitude,
  altitude: item.altitude ?? pos.altitude,
  address: item.address || pos.address || pos.attributes?.address || '',
  speed: item.speed ?? (pos.speed != null ? pos.speed * 1.852 : item.speed),
});

const knownPosition = (item) => {
  if (hasCoords(item)) return item;
  const byId = item.positionId != null ? posStore().get(String(item.positionId)) : null;
  if (hasCoords(byId)) return byId;
  const key = timeKey(item.deviceId, item.eventTime);
  const byTime = key ? timeDone.get(key) : null;
  return hasCoords(byTime) ? byTime : null;
};

export const resolveAddress = async (lat, lng, options) =>
  (await fetchGoogleAddress(Number(lat), Number(lng), undefined, options)) || '';

export const prefetchEventPopups = async (items = []) => {
  const list = items.slice(0, 30);
  await ensurePositions(list.filter((i) => !hasCoords(i) && i.positionId).map((i) => i.positionId));
  const byTime = list.filter((i) => !hasCoords(i) && !i.positionId && i.deviceId != null && i.eventTime).slice(0, 12);
  await Promise.all(byTime.map((i) => positionAtTime(i.deviceId, i.eventTime)));
  list.slice(0, 15).forEach((i) => {
    const p = knownPosition(i);
    if (p && !i.address && !p.address) resolveAddress(Number(p.latitude), Number(p.longitude));
  });
};
if (typeof window !== 'undefined') window.__TL_PREFETCH_EVENTS__ = prefetchEventPopups;

const ADDR_DEBUG = typeof window !== 'undefined' && /[?&]addrdebug\b/.test(window.location.search);

const RotatingCircle = () => (
  <>
    <style>{'@keyframes tl-event-spin{to{transform:rotate(360deg)}}'}</style>
    <span
      aria-label="Resolving address"
      style={{
        display: 'inline-block', width: 14, height: 14, borderRadius: '50%',
        border: '2px solid color-mix(in srgb, var(--tl-btn-accent, var(--tl-accent, #20aab2)) 25%, transparent)',
        borderTopColor: 'var(--tl-btn-accent, var(--tl-accent, #20aab2))',
        animation: 'tl-event-spin .7s linear infinite', verticalAlign: 'middle',
      }}
    />
  </>
);

const Row = ({ label, children, space }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '76px minmax(0, 1fr)', alignItems: 'start', padding: '4px 0', fontSize: 12.5, lineHeight: '18px', fontFamily: FONT, marginBottom: space ? 6 : 0 }}>
    <div style={{ fontWeight: 600, color: LABEL, fontSize: 12.5 }}>{label}</div>
    <div style={{ color: VALUE, wordBreak: 'break-word' }}>{children}</div>
  </div>
);

const EventMapPopup = () => {
  const { map } = useMap() || {};
  const mapRef = useRef(null);
  mapRef.current = map;
  const overlayRef = useRef(null);
  const latLngRef = useRef(null);
  const popupCardRef = useRef(null);
  const openedAtRef = useRef(0);
  const clickToken = useRef(0);
  const [event, setEvent] = useState(null);
  const [host, setHost] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!map || !window.google?.maps?.OverlayView) return undefined;
    const div = document.createElement('div');
    div.style.cssText = 'position:absolute;width:0;height:0;z-index:9999;';
    const overlay = new window.google.maps.OverlayView();
    overlay.onAdd = () => { overlay.getPanes().floatPane.appendChild(div); setHost(div); };
    overlay.draw = () => {
      const proj = overlay.getProjection();
      const ll = latLngRef.current;
      if (!proj || !ll) return;
      const p = proj.fromLatLngToDivPixel(new window.google.maps.LatLng(ll.lat, ll.lng));
      if (p) { div.style.left = `${p.x}px`; div.style.top = `${p.y}px`; }
    };
    overlay.onRemove = () => { div.remove(); setHost(null); };
    overlay.setMap(map);
    overlayRef.current = overlay;
    return () => { overlay.setMap(null); overlayRef.current = null; };
  }, [map]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 2800);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    const show = (item) => {
      latLngRef.current = { lat: Number(item.latitude), lng: Number(item.longitude) };
      mapRef.current?.setCenter(latLngRef.current);
      overlayRef.current?.draw();
      setNotice('');
      openedAtRef.current = Date.now();
      setEvent(item);
    };
    const onEvent = (e) => {
      const item = e.detail || {};
      const token = ++clickToken.current;
      const known = knownPosition(item);
      if (known) { show(known === item ? item : withPosition(item, known)); return; }
      (async () => {
        let pos = null;
        if (item.positionId != null) {
          await ensurePositions([item.positionId]);
          pos = posStore().get(String(item.positionId));
        }
        if (!hasCoords(pos)) pos = await positionAtTime(item.deviceId, item.eventTime);
        if (token !== clickToken.current) return;
        if (hasCoords(pos)) show(withPosition(item, pos));
        else setNotice('No location was saved for this event.');
      })();
    };
    window.addEventListener('tl:event-map-popup', onEvent);
    return () => window.removeEventListener('tl:event-map-popup', onEvent);
  }, []);

  useEffect(() => {
    if (!event) return undefined;
    const onDocPointerDown = (e) => {
      if (Date.now() - openedAtRef.current < 120) return;
      const card = popupCardRef.current;
      if (card && card.contains(e.target)) return;
      setEvent(null);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setEvent(null);
    };
    document.addEventListener('mousedown', onDocPointerDown, true);
    document.addEventListener('touchstart', onDocPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocPointerDown, true);
      document.removeEventListener('touchstart', onDocPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [event]);

  useLayoutEffect(() => { if (event) overlayRef.current?.draw(); }, [event]);

  const lat = Number(event?.latitude);
  const lng = Number(event?.longitude);
  const hasValid = Boolean(event) && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
  const { address: unitAddress } = useUnitAddress(hasValid ? event : null);
  const address = unitAddress || 'Resolving address…';

  const noticeEl = notice
    ? createPortal(
      <div style={{ position: 'fixed', left: '50%', bottom: 28, transform: 'translateX(-50%)', zIndex: 10000, background: '#202B38', color: '#fff', fontFamily: FONT, fontSize: 13, fontWeight: 500, padding: '9px 16px', borderRadius: 10, boxShadow: '0 8px 22px rgba(15,40,50,.3)' }}>
        {notice}
      </div>,
      document.body,
    )
    : null;

  if (!event || !host) return noticeEl;
  const title = formatEventTitle(event);

  const openGoogleMaps = () => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <>
      {noticeEl}
      {createPortal(
        <div style={{ position: 'absolute', left: 0, top: 0, fontFamily: FONT }}>
          <div ref={popupCardRef} style={{ position: 'absolute', left: -151, bottom: 14, width: 302, maxWidth: 'calc(100vw - 24px)', background: '#fff', borderRadius: 12, border: `1px solid ${BORDER}`, boxShadow: '0 12px 32px rgba(15,23,42,.18), 0 2px 6px rgba(15,23,42,.06)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 12px 8px', borderBottom: `1px solid ${DIVIDER}` }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill={ARROW} style={{ flexShrink: 0, transform: 'rotate(45deg)' }} aria-hidden="true">
                <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z" />
              </svg>
              <div style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 600, color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{event.unitName || event.deviceName || 'Device'}</div>
              <button type="button" aria-label="Close" onClick={() => setEvent(null)} style={{ flexShrink: 0, width: 26, height: 26, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${BORDER}`, background: '#fff', borderRadius: 8, cursor: 'pointer' }}>
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="#6B7684" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M1 1l8 8M9 1l-8 8" /></svg>
              </button>
            </div>
            <div style={{ padding: '8px 12px 10px' }}>
              <Row label="Event" space>{title}</Row>
              <Row label="Address">
{address === 'Resolving address…' ? <RotatingCircle /> : (() => {
                  const addr = String(address || '');
                  const cut = addr.lastIndexOf(' ');
                  const addrStyle = { fontSize: 12, fontWeight: 400, color: '#1E293B', lineHeight: 1.32 };
                  if (cut <= 0) return <span style={addrStyle}>{addr}<button type="button" aria-label="View on Google Maps" title="View on Google Maps" onClick={openGoogleMaps} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 18, padding: 0, marginLeft: 3, verticalAlign: 'middle', border: '1px solid #E2E8F0', borderRadius: 5, background: '#FFFFFF', color: '#334155', cursor: 'pointer' }}><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg></button></span>;
                  return <span style={addrStyle}>{addr.slice(0, cut + 1)}<span style={{ whiteSpace: 'nowrap' }}>{addr.slice(cut + 1)}<button type="button" aria-label="View on Google Maps" title="View on Google Maps" onClick={openGoogleMaps} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 18, padding: 0, marginLeft: 3, verticalAlign: 'middle', border: '1px solid #E2E8F0', borderRadius: 5, background: '#FFFFFF', color: '#334155', cursor: 'pointer' }}><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg></button></span></span>;
                })()}
              </Row>
              {ADDR_DEBUG && <div style={{ fontSize: 10, lineHeight: '14px', color: '#94A3B8', wordBreak: 'break-all', padding: '0 0 4px 76px' }}>{JSON.stringify(window.__TL_ADDR_DIAG__ || {})}</div>}
              <Row label="Map">
                <button type="button" onClick={openGoogleMaps} style={{ border: 0, background: 'none', padding: 0, color: LINK, cursor: 'pointer', fontSize: 12.5, fontFamily: 'inherit', textDecoration: 'underline' }}>Preview</button>
              </Row>
              {!!event.geofenceName && <Row label="Geofence">{event.geofenceName}</Row>}
              {event.altitude != null && event.altitude !== '' && <Row label="Altitude">{Math.round(Number(event.altitude))} m</Row>}
              {event.speed != null && event.speed !== '' && <Row label="Speed">{Math.round(Number(event.speed))} km/h</Row>}
              <Row label="Time">{event.timeText || fmtTime(event.eventTime)}</Row>
              {!!event.durationText && <Row label="Duration">{event.durationText}</Row>}
              {!!event.endTime && <Row label="Ended">{fmtTime(event.endTime)}</Row>}
            </div>
            <div style={{ position: 'absolute', left: '50%', bottom: -8, width: 14, height: 14, marginLeft: -7, background: '#fff', transform: 'rotate(45deg)', borderRight: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}` }} />
          </div>
        </div>,
        host,
      )}
    </>
  );
};

export default EventMapPopup;
export { prefetchEventPopups as prefetch };