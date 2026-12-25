import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, Button, Collapse, IconButton, MenuItem, Select, Tooltip, Typography } from '@mui/material';
import HistoryIcon from '@mui/icons-material/History';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import DownloadIcon from '@mui/icons-material/Download';
import DeleteIcon from '@mui/icons-material/Delete';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import WorkspaceSplitLayout from '../../layout/WorkspaceSplitLayout';
import { HistoryStatusCard } from '../../statuscard';
import { buildEventMatcher, humanizeType, openEventPopup, resetHistoryState, setHistoryState } from '../../map/historyStore';
import { fetchGoogleAddress, nearestKnownAddress, useGoogleAddressStatus } from '../../map/address/googleAddress';
import DateRangeDialog, { PRESETS, fmtRange, presetRange } from './DateRangeDialog';

const ACCENT = 'var(--tl-btn-accent, var(--tl-accent, #20aab2))';
const INK = '#202B38'; const MUTED = '#64748B'; const BORDER = '#E7EAEE'; const SOFT = '#F5F8FA';
const STOP_MIN = 5; const KNOTS = 1.852;
const api = (url, signal) => fetch(url, { credentials: 'include', headers: { Accept: 'application/json' }, signal });
const toArr = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
const timeOf = (p) => new Date(p?.fixTime || p?.deviceTime || p?.serverTime).getTime();
const kph = (p) => Math.round(Number(p?.speed || 0) * KNOTS);
const pad2 = (n) => String(n).padStart(2, '0');
const fmtTime = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
const fmtDateTime = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString(); };
const haversineKm = (a, b) => {
  const R = 6371; const dLat = ((b.latitude - a.latitude) * Math.PI) / 180; const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.latitude * Math.PI) / 180) * Math.cos((b.latitude * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};
const isStopped = (p) => (p?.attributes?.motion != null ? !p.attributes.motion : Number(p?.speed || 0) < 2);
const computeStops = (positions) => {
  const stops = []; let run = [];
  const flush = () => {
    if (run.length >= 2) {
      const first = run[0]; const last = run[run.length - 1];
      const duration = timeOf(last.p) - timeOf(first.p);
      if (duration >= STOP_MIN * 60000) stops.push({ ...first.p, startTime: first.p.fixTime || first.p.serverTime, endTime: last.p.fixTime || last.p.serverTime, duration, positionIndex: first.i });
    }
    run = [];
  };
  positions.forEach((p, i) => (isStopped(p) ? run.push({ p, i }) : flush()));
  flush(); return stops;
};
const squareBtn = { border: `1px solid ${BORDER}`, borderRadius: '10px', color: MUTED, width: 36, height: 36, bgcolor: '#fff', '&:hover': { bgcolor: '#F8FAFC' } };
const labelSx = { fontSize: 12, fontWeight: 600, color: INK, mb: '4px', lineHeight: 1.2 };
const fieldSx = { height: 38, borderRadius: '9px', bgcolor: '#fff', fontSize: 13, fontWeight: 500, color: INK, boxSizing: 'border-box', '& .MuiSelect-select': { height: '38px !important', minHeight: '38px !important', py: '0 !important', pl: '12px', pr: '34px !important', display: 'flex', alignItems: 'center', boxSizing: 'border-box' }, '& fieldset': { borderColor: BORDER }, '&:hover fieldset': { borderColor: ACCENT }, '&.Mui-focused fieldset': { borderColor: ACCENT } };

const resolveCardAddress = (p, geoAddress) => {
  if (!p) return '';
  const direct = (p.address || p.attributes?.address || '').trim();
  if (direct) return direct;
  if (geoAddress && geoAddress.trim()) return geoAddress.trim();
  const lat = Number(p.latitude);
  const lng = Number(p.longitude);
  const near = nearestKnownAddress(lat, lng, 5000);
  if (near) return near;
  return '';
};

function Addr({ p, sx, priority = 6 }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: '500px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const lat = p ? Number(p.latitude) : NaN;
  const lng = p ? Number(p.longitude) : NaN;
  const hasDirect = Boolean((p?.address || p?.attributes?.address || '').trim());
  const valid = Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
  const geo = useGoogleAddressStatus(seen && !hasDirect && valid ? lat : NaN, seen && !hasDirect && valid ? lng : NaN, undefined, { priority });
  const text = resolveCardAddress(p, geo.address);
  const display = text || (geo.loading ? 'Resolving address…' : 'Address unavailable');
  return <Typography ref={ref} sx={{ fontSize: 12, color: MUTED, minHeight: 18, lineHeight: 1.35, ...sx }} title={display}>{display}</Typography>;
}

export default function HistoryPage({ collapsed, onToggleCollapse }) {
  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState('');
  const [range, setRange] = useState(() => presetRange('today'));
  const [preset, setPreset] = useState('today');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [positions, setPositions] = useState([]);
  const [events, setEvents] = useState([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasRun, setHasRun] = useState(false);
  const [cardHost, setCardHost] = useState(null);
  const [deviceSearch, setDeviceSearch] = useState('');
  const abortRef = useRef(null);

  useEffect(() => { setCardHost(document.getElementById('main-page-renderer')); }, []);
  useEffect(() => {
    const c = new AbortController();
    api('/api/devices', c.signal).then(async (r) => { if (r.ok) setDevices(toArr(await r.json())); }).catch(() => {});
    return () => c.abort();
  }, []);

  const selectedDevice = devices.find((d) => String(d.id) === String(deviceId));
  const deviceName = selectedDevice?.name || '';
  const stops = useMemo(() => computeStops(positions), [positions]);
  const summary = useMemo(() => {
    let distance = 0; let maxSpeed = 0;
    positions.forEach((p, i) => { if (i) distance += haversineKm(positions[i - 1], p); maxSpeed = Math.max(maxSpeed, kph(p)); });
    const mins = positions.length > 1 ? Math.max(0, Math.round((timeOf(positions.at(-1)) - timeOf(positions[0])) / 60000)) : 0;
    return { distance, maxSpeed, mins };
  }, [positions]);

  useEffect(() => { setHistoryState({ deviceId, deviceName, positions, stops, events }); }, [deviceId, deviceName, positions, stops, events]);
  useEffect(() => { setHistoryState({ index }); }, [index]);
  useEffect(() => () => { abortRef.current?.abort(); resetHistoryState(); }, []);

  const jumpToIndex = useCallback((i) => {
    setIndex((prev) => {
      const next = typeof i === 'function' ? i(prev) : i;
      return Number.isFinite(next) ? Math.max(0, next) : prev;
    });
  }, []);

  const loadHistory = useCallback(async () => {
    if (!deviceId || !range) return;
    if (range.to < range.from) return setError('The end must be after the start.');
    abortRef.current?.abort();
    const controller = new AbortController(); abortRef.current = controller;
    setLoading(true); setError(''); setHasRun(true); setIndex(0); setPositions([]); setEvents([]);
    const qs = new URLSearchParams({ deviceId, from: range.from.toISOString(), to: range.to.toISOString() });
    try {
      const [posRes, evRes] = await Promise.allSettled([api(`/api/positions?${qs}`, controller.signal), api(`/api/events?${qs}`, controller.signal)]);
      if (controller.signal.aborted) return;
      if (posRes.status !== 'fulfilled' || !posRes.value.ok) throw new Error('positions');
      const pos = toArr(await posRes.value.json()).filter((p) => Number.isFinite(Number(p.latitude))).sort((a, b) => timeOf(a) - timeOf(b));
      setPositions(pos);
      if (evRes.status === 'fulfilled' && evRes.value.ok) setEvents(toArr(await evRes.value.json()).sort((a, b) => new Date(a.eventTime || a.serverTime) - new Date(b.eventTime || b.serverTime)));
    } catch (e) {
      if (e.name !== 'AbortError') { setError('Could not load history. Try a smaller date range.'); setPositions([]); setEvents([]); }
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }, [deviceId, range]);

  const clearHistory = () => { abortRef.current?.abort(); setPositions([]); setEvents([]); setIndex(0); setHasRun(false); setError(''); setLoading(false); };
  const applyPreset = (id) => { if (id === 'custom') return setDialogOpen(true); setPreset(id); setRange(presetRange(id)); setError(''); };
  const downloadCsv = () => {
    if (!positions.length) return;
    const rows = positions.map((p) => [p.fixTime || p.serverTime, p.latitude, p.longitude, kph(p), p.course, p.altitude].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
    const url = URL.createObjectURL(new Blob([['time,latitude,longitude,speed_kph,course,altitude', ...rows].join('\n')], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `history-${deviceId}-${new Date().toISOString().slice(0, 10)}.csv` });
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  const segments = useMemo(() => {
    const out = []; if (!positions.length) return out;
    let start = 0; let parked = isStopped(positions[0]);
    const push = (end) => {
      const a = positions[start]; const b = positions[end];
      out.push({ type: parked ? 'Parking' : 'Drive', startIndex: start, endIndex: end,
        startTime: a.fixTime || a.serverTime, endTime: b.fixTime || b.serverTime,
        startAddress: a.address || '', endAddress: b.address || '',
        durationMin: Math.max(0, Math.round((timeOf(b) - timeOf(a)) / 60000)) });
    };
    positions.forEach((p, i) => { const s2 = isStopped(p); if (i && s2 !== parked) { push(i - 1); start = i; parked = s2; } });
    push(positions.length - 1);
    const evs = events.filter((e) => /ignition/i.test(e.type || '')).map((e) => ({ type: humanizeType(e.type), event: e, startTime: e.eventTime || e.serverTime, startAddress: '' }));
    return [...out, ...evs].sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  }, [positions, events]);
  const drivingMin = segments.filter((x) => x.type === 'Drive').reduce((n, x) => n + x.durationMin, 0);
  const parkedMin = segments.filter((x) => x.type === 'Parking').reduce((n, x) => n + x.durationMin, 0);
  const fmtDur = (m) => `${Math.floor(m / 60)}h ${pad2(m % 60)}m`;

  const matchEvent = useMemo(() => buildEventMatcher(positions), [positions]);
  const [visibleCards, setVisibleCards] = useState(30);
  useEffect(() => { setVisibleCards(30); }, [positions]);

  const openWithResolvedAddress = useCallback(async (ev, point) => {
    if (!point) return;
    const immediate = resolveCardAddress(point, '');
    openEventPopup({ ...ev, address: immediate }, point, deviceName);
    if (!(point.address || point.attributes?.address) && Number.isFinite(Number(point.latitude)) && Number.isFinite(Number(point.longitude))) {
      const resolved = await fetchGoogleAddress(Number(point.latitude), Number(point.longitude), undefined, { priority: 30 });
      if (resolved && resolved !== immediate) {
        openEventPopup({ ...ev, address: resolved }, point, deviceName);
      }
    }
  }, [deviceName]);

  const selectEvent = (ev) => {
    const i = matchEvent(ev);
    if (i >= 0) { jumpToIndex(i); openWithResolvedAddress(ev, positions[i]); }
  };

  const selectSegment = (seg) => {
    const point = positions[seg.startIndex];
    if (!point) return;
    jumpToIndex(seg.startIndex);
    openWithResolvedAddress({
      type: seg.type === 'Parking' ? 'Parked Started' : 'Moving Started',
      eventTime: seg.startTime,
      endTime: seg.endTime,
      durationText: `${seg.durationMin} min ${seg.type === 'Parking' ? 'parked' : 'moving'}`,
    }, point);
  };

  const onCardsScroll = (e) => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 600) setVisibleCards((n) => Math.min(n + 30, segments.length));
  };

  const panel = ({ collapse }) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minHeight: 0, bgcolor: '#fff' }}>
      <Box sx={{ px: '10px', pt: '8px', pb: '6px', display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
        <IconButton onClick={collapse} aria-label="Collapse panel" sx={{ ...squareBtn, width: 30, height: 30, borderRadius: '9px', color: INK }}><ChevronLeftIcon sx={{ fontSize: 24 }} /></IconButton>
        <HistoryIcon sx={{ color: ACCENT, fontSize: 20 }} />
        <Typography sx={{ flex: 1, fontSize: 15, fontWeight: 700, color: INK }}>History</Typography>
      </Box>
      <Box sx={{ px: '10px', pt: '0px', pb: '10px', borderBottom: `1px solid ${BORDER}`, flexShrink: 0 }}>
        <Typography sx={labelSx}>Device</Typography>
        <Select fullWidth displayEmpty value={deviceId} onChange={(e) => setDeviceId(e.target.value)} IconComponent={KeyboardArrowDownIcon}
          renderValue={(v) => v ? selectedDevice?.name || 'Device' : <span style={{ color: '#94A3B8' }}>Select device...</span>}
          MenuProps={{ autoFocus: false, slotProps: { paper: { sx: { maxHeight: 360, borderRadius: '12px', mt: '4px' } } } }} sx={fieldSx}
          onClose={() => setDeviceSearch('')}>
          <Box sx={{ px: '10px', py: '8px', position: 'sticky', top: 0, bgcolor: '#fff', zIndex: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px', height: 40, px: '12px', borderRadius: '999px', bgcolor: '#F1F7F8' }}>
              <SearchIcon sx={{ fontSize: 18, color: MUTED }} />
              <input autoFocus value={deviceSearch} placeholder="Search devices" onChange={(e) => setDeviceSearch(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                style={{ border: 0, outline: 0, background: 'transparent', fontSize: 14, width: '100%', color: INK }} />
            </Box>
          </Box>
          {devices.filter((d) => !deviceSearch || String(d.name).toLowerCase().includes(deviceSearch.toLowerCase()))
            .map((d) => <MenuItem key={d.id} value={String(d.id)} sx={{ fontSize: 14, py: '10px' }}>{d.name}</MenuItem>)}
        </Select>
        <Typography sx={{ ...labelSx, mt: '10px' }}>Date</Typography>
        <Box role="button" tabIndex={0} onClick={() => setDialogOpen(true)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setDialogOpen(true)}
          sx={{ height: 38, display: 'flex', alignItems: 'center', gap: '6px', pl: '12px', pr: '6px', border: `1px solid ${BORDER}`, borderRadius: '9px', cursor: 'pointer', boxSizing: 'border-box', bgcolor: '#fff', '&:hover': { borderColor: ACCENT } }}>
          <Typography noWrap sx={{ flex: 1, fontSize: 13, fontWeight: 500, color: range ? INK : '#94A3B8' }}>{range ? fmtRange(range) : 'Select date range...'}</Typography>
          {range && <IconButton size="small" aria-label="Clear date" onClick={(e) => { e.stopPropagation(); setRange(null); setPreset(null); }} sx={{ p: '2px', color: MUTED }}><CloseIcon sx={{ fontSize: 16 }} /></IconButton>}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: '6px', mb: '2px' }}>
          <Button onClick={() => setAdvancedOpen((o) => !o)} endIcon={<KeyboardArrowDownIcon sx={{ transition: 'transform .2s', transform: advancedOpen ? 'rotate(180deg)' : 'none' }} />}
            sx={{ textTransform: 'none', fontSize: 13, fontWeight: 500, color: ACCENT, minHeight: 32 }}>Advanced</Button>
        </Box>
        <Collapse in={advancedOpen} unmountOnExit>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px', pb: '10px' }}>
            {PRESETS.map((p) => (
              <Box key={p.id} role="button" tabIndex={0} onClick={() => applyPreset(p.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && applyPreset(p.id)}
                sx={{ height: 26, px: '10px', display: 'inline-flex', alignItems: 'center', borderRadius: '999px', cursor: 'pointer', fontSize: 12, fontWeight: 500,
                  border: `1px solid ${preset === p.id ? ACCENT : '#D9E1E8'}`, color: preset === p.id ? ACCENT : MUTED }}>{p.label}</Box>
            ))}
          </Box>
        </Collapse>
        <Box sx={{ display: 'flex', gap: '8px', mt: '4px' }}>
          <Button fullWidth onClick={loadHistory} disabled={!deviceId || !range || loading}
            sx={{ height: 38, borderRadius: '9px', textTransform: 'none', fontSize: 13, fontWeight: 600, color: '#fff', bgcolor: ACCENT, boxShadow: 'none', '&:hover': { bgcolor: ACCENT, opacity: .92 }, '&.Mui-disabled': { color: '#fff', bgcolor: ACCENT, opacity: .45 } }}>
            {loading ? 'Loading...' : 'Show history'}
          </Button>
          <Tooltip title="Download CSV" arrow><span><IconButton onClick={downloadCsv} disabled={!positions.length} sx={{ ...squareBtn, width: 38, height: 38, borderRadius: '9px', color: ACCENT }}><DownloadIcon /></IconButton></span></Tooltip>
          <Tooltip title="Clear history" arrow><span><IconButton onClick={clearHistory} disabled={!hasRun} sx={{ ...squareBtn, width: 38, height: 38, borderRadius: '9px', color: '#F87171' }}><DeleteIcon /></IconButton></span></Tooltip>
        </Box>
        {error && <Box role="alert" sx={{ mt: '10px', p: '8px 10px', borderRadius: '8px', bgcolor: '#FFF1F1', color: '#DC2626', fontSize: 12 }}>{error}</Box>}
      </Box>

      {loading && !positions.length ? <Box sx={{ flex: 1 }} />
      : !positions.length ? (
          <Box sx={{ flex: 1, minHeight: 0, px: '36px', pt: '18px', textAlign: 'center', bgcolor: '#fff' }}>
            <Box sx={{ width: 44, height: 44, mx: 'auto', borderRadius: '50%', bgcolor: '#F3F5F7', display: 'grid', placeItems: 'center', color: '#9AA5B1' }}>
              <HistoryIcon sx={{ fontSize: 23 }} />
            </Box>
            <Typography sx={{ mt: '10px', fontSize: 14, fontWeight: 700, color: INK }}>{hasRun && !error ? 'No data for this range' : 'No history yet'}</Typography>
            <Typography sx={{ mt: '6px', fontSize: 12.5, lineHeight: 1.45, color: MUTED }}>{hasRun && !error ? 'Try another date range or device.' : 'Select a device and date, then tap Show history.'}</Typography>
          </Box>
        )
      : (<>
          <Box onScroll={onCardsScroll} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: '10px', pt: '10px', pb: '10px', bgcolor: '#fff', WebkitOverflowScrolling: 'touch' }}>
            <Box sx={{ border: `1px solid ${BORDER}`, borderRadius: '12px', p: '12px', mb: '10px' }}>
              <Typography sx={{ fontSize: 13, fontWeight: 700, color: INK, mb: '8px' }}>Playback summary</Typography>
              <Box sx={{ display: 'flex', gap: '6px', minWidth: 0 }}><Typography sx={{ fontSize: 12, color: MUTED, flexShrink: 0 }}>From (A):</Typography><Addr p={positions[0]} priority={12} sx={{ color: INK, flex: 1, minWidth: 0 }} /></Box>
              <Box sx={{ display: 'flex', gap: '6px', minWidth: 0, mt: '4px' }}><Typography sx={{ fontSize: 12, color: MUTED, flexShrink: 0, minWidth: 52 }}>To (B):</Typography><Addr p={positions.at(-1)} priority={12} sx={{ color: INK, flex: 1, minWidth: 0 }} /></Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', mt: '10px', py: '8px', borderRadius: '8px', bgcolor: SOFT, textAlign: 'center' }}>
                {[['Driving', fmtDur(drivingMin)], ['Parked', fmtDur(parkedMin)], ['Distance', `${summary.distance.toFixed(2)} km`]].map(([l, v]) => (
                  <Box key={l}><Typography sx={{ fontSize: 11, color: MUTED }}>{l}</Typography><Typography sx={{ fontSize: 13, fontWeight: 700, color: ACCENT }}>{v}</Typography></Box>
                ))}
              </Box>
            </Box>
            {segments.slice(0, visibleCards).map((seg, i) => seg.event ? (
              <Box key={`e${i}`} onClick={() => selectEvent(seg.event)} sx={{ cursor: 'pointer', border: `1px solid ${BORDER}`, borderLeft: '3px solid #EF4444', borderRadius: '12px', p: '12px', mb: '10px', contentVisibility: 'auto', containIntrinsicSize: '80px', display: 'flex', gap: '10px' }}>
                <NotificationsActiveIcon sx={{ color: ACCENT, fontSize: 20, mt: '2px' }} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 700, color: INK }}>{seg.type.replace('IgnitionOn', 'Ignition ON').replace('IgnitionOff', 'Ignition OFF')}</Typography>
                  <Typography sx={{ fontSize: 12, color: MUTED }}>{fmtTime(seg.startTime)} · {kph(positions[matchEvent(seg.event)] || {})} kph</Typography>
                  <Addr p={positions[matchEvent(seg.event)]} />
                </Box>
              </Box>
            ) : (
              <Box key={`s${i}`} onClick={() => selectSegment(seg)} sx={{ cursor: 'pointer', border: `1px solid ${BORDER}`, borderRadius: '12px', p: '12px', mb: '10px', contentVisibility: 'auto', containIntrinsicSize: '170px', bgcolor: index >= seg.startIndex && index <= seg.endIndex ? SOFT : '#fff' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px', mb: '8px' }}>
                  <Box sx={{ width: 22, height: 22, borderRadius: '50%', display: 'grid', placeItems: 'center', color: '#fff', fontSize: 12, fontWeight: 700, bgcolor: seg.type === 'Parking' ? ACCENT : '#16A34A' }}>{seg.type === 'Parking' ? 'P' : 'D'}</Box>
                  <Typography sx={{ fontSize: 14, fontWeight: 700, color: seg.type === 'Parking' ? ACCENT : '#16A34A' }}>{seg.type}</Typography>
                </Box>
                <Typography sx={{ fontSize: 12, fontWeight: 600, color: INK }}>{seg.type} start: {fmtDateTime(seg.startTime)}</Typography>
                <Addr p={positions[seg.startIndex]} />
                <Typography sx={{ fontSize: 12, fontWeight: 600, color: INK, mt: '6px' }}>{seg.type} end: {fmtDateTime(seg.endTime)}</Typography>
                <Addr p={positions[seg.endIndex]} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: '10px', pt: '8px', borderTop: `1px solid ${BORDER}` }}>
                  <Typography sx={{ fontSize: 12, color: MUTED }}>Driver:</Typography><Typography sx={{ fontSize: 12, color: INK }}>-</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: '4px' }}>
                  <Typography sx={{ fontSize: 12, color: MUTED }}>Duration:</Typography><Typography sx={{ fontSize: 12, fontWeight: 700, color: INK }}>{seg.durationMin} min</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </>)}
    </Box>
  );

  return (<>
    <WorkspaceSplitLayout id="history-workspace" panelId="history-panel" panelLabel="History panel" expandLabel="Open history"
      expandIcon={<HistoryIcon sx={{ fontSize: 18 }} />} collapsed={collapsed} onToggleCollapse={onToggleCollapse} panel={panel} />
    <DateRangeDialog open={dialogOpen} value={range} presetId={preset} onClose={() => setDialogOpen(false)}
      onApply={(next, presetId) => { setRange(next); setPreset(presetId); setError(''); setDialogOpen(false); }} />
    {cardHost && positions.length > 0 && createPortal(
      <HistoryStatusCard positions={positions} currentIndex={index} onIndexChange={jumpToIndex}
        onRowSelectPopup={(p) => p && openWithResolvedAddress({ type: 'Position', eventTime: p.fixTime || p.serverTime }, p)} />,
      cardHost)}
  </>);
}