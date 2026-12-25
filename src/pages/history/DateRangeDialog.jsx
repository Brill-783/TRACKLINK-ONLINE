import React, { useEffect, useMemo, useState } from 'react';
import { Box, Button, Dialog, IconButton, Typography } from '@mui/material';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

import { BRAND } from '../../brand/brand';
const ACCENT = BRAND.primary || '#0FA9B5'; // system theme colour, not changed
const INK = '#202B38'; const MUTED = '#64748B'; const BORDER = '#E7EAEE'; const RANGE_BG = '#E3F6F8';
const pad = (n) => String(n).padStart(2, '0');
export const fmtDate = (d) => `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
export const fmtHM = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const fmtStamp = (d) => `${fmtDate(d)} ${fmtHM(d)}`;
export const fmtRange = (r) => (r ? `${fmtStamp(r.from)} — ${fmtStamp(r.to)}` : '');
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const endOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59);
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const PRESETS = [
  { id: 'hour', label: 'Last hour' }, { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' }, { id: 'week', label: 'Last week' },
  { id: 'month', label: 'This month' }, { id: 'custom', label: 'Custom range' },
];
export const presetRange = (id) => {
  const now = new Date();
  switch (id) {
    case 'hour': return { from: new Date(now - 3600000), to: now };
    case 'yesterday': { const y = addDays(now, -1); return { from: startOfDay(y), to: endOfDay(y) }; }
    case 'week': return { from: new Date(now - 7 * 86400000), to: now };
    case 'month': return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: endOfDay(now) };
    default: return { from: startOfDay(now), to: endOfDay(now) };
  }
};

function Month({ base, start, end, onPick, showPrev, showNext, onNav }) {
  const first = new Date(base.getFullYear(), base.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7; // Monday first, like image
  const daysInMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, i) => addDays(first, i - offset));
  const today = startOfDay(new Date());
  return (
    <Box sx={{ flex: 1, minWidth: 0, border: `1px solid ${BORDER}`, borderRadius: '12px', p: '12px' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', height: 28 }}>
        <Box sx={{ width: 28 }}>{showPrev && <IconButton size="small" onClick={() => onNav(-1)}><ChevronLeftIcon sx={{ fontSize: 18 }} /></IconButton>}</Box>
        <Typography sx={{ flex: 1, textAlign: 'center', fontSize: 14, fontWeight: 600, color: INK }}>
          {base.toLocaleString([], { month: 'short' })} {base.getFullYear()}
        </Typography>
        <Box sx={{ width: 28 }}>{showNext && <IconButton size="small" onClick={() => onNav(1)}><ChevronRightIcon sx={{ fontSize: 18 }} /></IconButton>}</Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', mt: '6px' }}>
        {['Mo','Tu','We','Th','Fr','Sa','Su'].map((d) => <Typography key={d} sx={{ textAlign: 'center', fontSize: 11, color: MUTED, py: '4px' }}>{d}</Typography>)}
        {cells.map((d, i) => {
          const inMonth = d.getMonth() === base.getMonth();
          const future = d > today;
          const selected = sameDay(d, start) || sameDay(d, end);
          const inRange = start && end && d > start && d < end;
          const isToday = sameDay(d, today);
          return (
            <Box key={i} role="button" aria-disabled={future} onClick={() => !future && onPick(startOfDay(d))}
              sx={{ height: 32, display: 'grid', placeItems: 'center', fontSize: 13, cursor: future ? 'default' : 'pointer',
                color: selected ? '#fff' : isToday ? ACCENT : !inMonth || future ? '#CBD5E1' : INK,
                bgcolor: selected ? ACCENT : inRange ? RANGE_BG : 'transparent',
                borderRadius: '50%', width: 32, margin: '0 auto', fontWeight: selected || isToday ? 600 : 400, boxShadow: isToday && !selected ? `inset 0 0 0 1.5px ${ACCENT}` : 'none',
                '&:hover': future ? {} : { bgcolor: selected ? ACCENT : RANGE_BG } }}>{d.getDate()}</Box>
          );
        })}
      </Box>
    </Box>
  );
}

const fieldSx = { height: 40, boxSizing: 'border-box', border: `1px solid ${BORDER}`, borderRadius: '8px', padding: '0 10px', fontSize: 14, color: INK, outlineColor: ACCENT, textAlign: 'center' };
function DateField({ value, onCommit }) {
  const [text, setText] = useState('');
  useEffect(() => { if (value) setText(fmtDate(value)); }, [value]);
  return <input aria-label="Date (dd-mm-yyyy)" inputMode="numeric" placeholder="dd-mm-yyyy" value={text} style={{ ...fieldSx, width: 118 }}
    onBlur={() => { if (!/^(\d{2})-(\d{2})-(\d{4})$/.test(text) && value) setText(fmtDate(value)); }}
    onChange={(e) => {
      const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
      const masked = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join('-');
      setText(masked);
      const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(masked); if (!m) return;
      const d = new Date(+m[3], +m[2] - 1, +m[1]);
      if (d.getDate() === +m[1] && d.getMonth() === +m[2] - 1) onCommit(d);
    }} />;
}

export default function DateRangeDialog({ open, value, presetId, onClose, onApply }) {
  const [startD, setStartD] = useState(null); const [endD, setEndD] = useState(null);
  const [fromTime, setFromTime] = useState('00:00'); const [toTime, setToTime] = useState('23:59');
  const [draftPreset, setDraftPreset] = useState('custom');
  const [view, setView] = useState(() => new Date());
  const [error, setError] = useState(''); const [awaitingEnd, setAwaitingEnd] = useState(false);
  const nextView = useMemo(() => new Date(view.getFullYear(), view.getMonth() + 1, 1), [view]);

  useEffect(() => {
    if (!open) return;
    const r = value || presetRange('today');
    setStartD(startOfDay(r.from)); setEndD(startOfDay(r.to));
    setFromTime(fmtHM(r.from)); setToTime(fmtHM(r.to));
    setDraftPreset(presetId || 'custom');
    setView(new Date(r.from.getFullYear(), r.from.getMonth(), 1));
    setAwaitingEnd(false); setError('');
  }, [open, value, presetId]);

  const pick = (d) => {
    setError(''); setDraftPreset('custom');
    if (!awaitingEnd) { setStartD(d); setEndD(null); setAwaitingEnd(true); return; }
    if (d < startD) { setEndD(startD); setStartD(d); } else setEndD(d);
    setAwaitingEnd(false);
  };
  const choosePreset = (id) => {
    setError(''); setAwaitingEnd(false); setDraftPreset(id);
    if (id === 'custom') return;
    const r = presetRange(id);
    setStartD(startOfDay(r.from)); setEndD(startOfDay(r.to));
    setFromTime(fmtHM(r.from)); setToTime(fmtHM(r.to));
    setView(new Date(r.from.getFullYear(), r.from.getMonth(), 1));
  };
  const apply = () => {
    if (!startD || !endD) return setError('Pick start and end date.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(fromTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(toTime)) return setError('Pick a valid time, like 00:00 and 23:59.');
    const [fh, fm] = fromTime.split(':').map(Number); const [th, tm] = toTime.split(':').map(Number);
    const from = new Date(startD.getFullYear(), startD.getMonth(), startD.getDate(), fh || 0, fm || 0);
    const to = new Date(endD.getFullYear(), endD.getMonth(), endD.getDate(), th || 0, tm || 0);
    if (to < from) return setError('The end must be after the start.');
    onApply({ from, to }, draftPreset);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth
      slotProps={{ backdrop: { sx: { backdropFilter: 'blur(6px)', backgroundColor: 'rgba(15,23,42,.35)' } }, paper: { sx: { borderRadius: '14px', m: '12px', maxWidth: 800 } } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2.5, height: 60, borderBottom: `1px solid ${BORDER}` }}>
        <CalendarTodayIcon sx={{ color: ACCENT, fontSize: 20 }} />
        <Typography sx={{ flex: 1, fontSize: 16, fontWeight: 600, color: INK }}>Select date range</Typography>
        <IconButton onClick={onClose} aria-label="Close"><CloseIcon /></IconButton>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'stretch' }}>
        <Box sx={{ width: { xs: '100%', sm: 150 }, flexShrink: 0, py: '18px', px: '18px', bgcolor: '#F7F8F9', borderRight: { sm: `1px solid ${BORDER}` }, display: 'flex', flexDirection: { xs: 'row', sm: 'column' }, flexWrap: 'wrap', gap: { xs: '14px', sm: '22px' } }}>
          {PRESETS.map((p) => (
            <Typography key={p.id} role="button" tabIndex={0} onClick={() => choosePreset(p.id)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && choosePreset(p.id)}
              sx={{ fontSize: 14, cursor: 'pointer', color: draftPreset === p.id ? ACCENT : MUTED, fontWeight: draftPreset === p.id ? 600 : 400 }}>{p.label}</Typography>
          ))}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0, p: '14px' }}>
          <Box sx={{ display: 'flex', gap: '12px', flexDirection: { xs: 'column', md: 'row' } }}>
            <Month base={view} start={startD} end={endD} onPick={pick} showPrev onNav={(n) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1))} />
            <Month base={nextView} start={startD} end={endD} onPick={pick} showNext onNav={(n) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1))} />
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '8px', mt: '16px', flexWrap: 'wrap' }}>
            <Typography sx={{ fontSize: 13, color: INK }}>From</Typography>
            <DateField value={startD} onCommit={(d) => { setStartD(d); setDraftPreset('custom'); setError(''); }} />
            <input type="time" aria-label="From time" value={fromTime} onChange={(e) => { setFromTime(e.target.value); setDraftPreset('custom'); setError(''); }} style={{ ...fieldSx, width: 118 }} />
            <Typography sx={{ color: MUTED }}>—</Typography>
            <Typography sx={{ fontSize: 13, color: INK }}>To</Typography>
            <DateField value={endD} onCommit={(d) => { setEndD(d); setDraftPreset('custom'); setError(''); }} />
            <input type="time" aria-label="To time" value={toTime} onChange={(e) => { setToTime(e.target.value); setDraftPreset('custom'); setError(''); }} style={{ ...fieldSx, width: 118 }} />
          </Box>
          {error && <Typography role="alert" sx={{ mt: 1.5, textAlign: 'center', fontSize: 12, color: '#DC2626' }}>{error}</Typography>}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.25, px: 2.5, py: 2 }}>
        <Button onClick={onClose} sx={{ height: 42, px: 3, borderRadius: '8px', textTransform: 'none', fontWeight: 600, color: ACCENT, border: `1px solid ${ACCENT}` }}>Cancel</Button>
        <Button onClick={apply} sx={{ height: 42, px: 3, borderRadius: '8px', textTransform: 'none', fontWeight: 600, color: '#fff', bgcolor: ACCENT, '&:hover': { bgcolor: ACCENT, opacity: 0.92 } }}>Apply range</Button>
      </Box>
    </Dialog>
  );
}
