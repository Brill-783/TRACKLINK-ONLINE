import React, { useEffect, useState } from 'react';
import { Autocomplete, Box, Button, Checkbox, Collapse, FormControlLabel, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import FormDialog from '../../forms/FormDialog';
import { FormGrid, FormInput, FormSelect, FullRow } from '../../forms/FormFields';
import { TYPES, typeOf } from './reportTypes';
import { COVERS, hasSchedule, serverType } from './schedule';

const empty = () => ({ title: '', type: 'General information', format: 'HTML', covers: '24h', days: [], timeFrom: '', timeTo: '', deviceIds: [], minStop: '', skipBlank: false, emails: [], schedule: {} });
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ACCENT = 'var(--tl-btn-accent, var(--tl-accent, #00bfda))';
const STOPS = [{ value: '', label: 'All stops' }, ...[1, 2, 5, 10, 30].map((n) => ({ value: n, label: `Over ${n} min` }))];

const Multi = ({ label, options, value, onChange, placeholder }) => (
  <Autocomplete multiple disableCloseOnSelect size="small" limitTags={3} options={options.map((o) => o[0])} value={value} onChange={(_, v) => onChange(v)}
    getOptionLabel={(id) => String(options.find((o) => o[0] === id)?.[1] ?? id)}
    renderInput={(p) => <FormInput {...p} label={label} placeholder={value.length ? '' : placeholder} />} />
);
const Check = ({ label, checked, onChange }) => (
  <FormControlLabel label={label} control={<Checkbox size="small" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} />} />
);

export default function ReportFormDialog({ open, mode, report, devices, saving, onClose, onSave, onGenerate }) {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [more, setMore] = useState(false);
  const [draft, setDraft] = useState('');
  useEffect(() => { if (open) { setForm({ ...empty(), ...report }); setError(''); setMore(false); setDraft(''); } }, [open, report]);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setPlan = (key, patch) => setForm((f) => ({ ...f, schedule: { ...f.schedule, [key]: { ...f.schedule[key], ...patch } } }));
  const type = typeOf(form.type);
  const scheduling = mode === 'schedule';
  const emails = [...new Set([...form.emails, draft.trim()].filter(Boolean))];

  const problem = () => {
    if (!type.def) return 'This report type is not connected to data yet';
    if (!form.deviceIds.length) return 'Select at least one device';
    return '';
  };
  const save = (e) => {
    e?.preventDefault?.();
    let issue = problem() || (!form.title.trim() && 'Enter a title');
    if (!issue && scheduling) {
      if (emails.some((m) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m))) issue = 'Check the email address';
      else if (!hasSchedule(form)) issue = 'Tick Daily, Weekly or Monthly';
      else if (!serverType(type.def)) issue = 'This report type shows live data only, so it cannot be scheduled';
    }
    if (issue) return setError(issue);
    const { sendAt, metas, speedLimit, ...rest } = form;
    onSave({ ...rest, emails: scheduling ? emails : [], schedule: scheduling ? form.schedule : {}, title: form.title.trim(), geofenceIds: form.geofenceIds || [] });
  };
  const run = () => { const issue = problem(); setError(issue); if (!issue) onGenerate(form); };

  const plan = (key, label, days) => {
    const p = form.schedule[key] || {};
    return (
      <FullRow>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '110px 1fr 1fr' }, gap: 1.25, alignItems: 'center' }}>
          <Check label={label} checked={p.on} onChange={(on) => setPlan(key, { on, time: p.time || '08:00', ...(days && { day: p.day ?? 1 }) })} />
          {p.on && <FormInput type="time" label={`${label} time`} value={p.time || ''} onChange={(time) => setPlan(key, { time })} />}
          {p.on && days && <FormSelect label={key === 'weekly' ? 'Day' : 'Date'} value={p.day ?? 1} onChange={(day) => setPlan(key, { day })} options={days} />}
        </Box>
      </FullRow>
    );
  };

  return (
    <FormDialog open={open} title={scheduling ? 'Schedule report' : 'Generate report'} onClose={onClose} onSubmit={save} submitting={saving} submitLabel="Save" error={error}>
      <FormGrid>
        <FormInput label="Title" placeholder="Insert title..." value={form.title} onChange={set('title')} />
        <Autocomplete disableClearable options={TYPES} value={type} onChange={(_, t) => set('type')(t.value)}
          isOptionEqualToValue={(a, b) => a.value === b.value} renderInput={(p) => <FormInput {...p} label="Type" />} />
        <FormSelect label="Format" value={form.format} onChange={set('format')} options={['HTML', 'PDF', { value: 'XLS', label: 'Excel (CSV)' }]} />
        {!scheduling && <FormSelect label="Report covers" value={form.covers} onChange={set('covers')} options={COVERS} />}
        <Multi label="Devices" options={devices.map((d) => [d.id, d.name])} value={form.deviceIds} onChange={set('deviceIds')} placeholder="Select devices..." />
        <FormSelect label="Stops" value={form.minStop} onChange={set('minStop')} options={STOPS} />
        <FullRow>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 1 }}>
            <Check label="Skip blank results" checked={form.skipBlank} onChange={set('skipBlank')} />
            <Button type="button" size="small" onClick={() => setMore(!more)} endIcon={<ExpandMoreIcon sx={{ transform: more ? 'rotate(180deg)' : 'none' }} />} sx={{ textTransform: 'none', color: ACCENT }}>
              Control days and time
            </Button>
          </Box>
          <Collapse in={more} unmountOnExit>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 1fr' }, gap: 1.5, pt: 1.5 }}>
              <Multi label="Days" options={WEEK.map((n, i) => [i, n])} value={form.days} onChange={set('days')} placeholder="All days" />
              <FormInput type="time" label="From time" value={form.timeFrom} onChange={set('timeFrom')} />
              <FormInput type="time" label="To time" value={form.timeTo} onChange={set('timeTo')} />
            </Box>
          </Collapse>
        </FullRow>
        {scheduling && (
          <>
            <FullRow>
              <Autocomplete multiple freeSolo options={[]} value={form.emails} inputValue={draft} onInputChange={(_, v) => setDraft(v)}
                onChange={(_, v) => { set('emails')(v); setDraft(''); }}
                renderInput={(p) => <FormInput {...p} label="Send to email" placeholder="Type an address and press Enter" />} />
              <Typography sx={{ fontSize: 12, color: '#64748B', mt: 0.5 }}>Any email address. You always receive a copy.</Typography>
            </FullRow>
            {plan('daily', 'Daily')}
            {plan('weekly', 'Weekly', WEEK.map((n, i) => ({ value: i, label: n })))}
            {plan('monthly', 'Monthly', Array.from({ length: 28 }, (_, i) => ({ value: i + 1, label: `Day ${i + 1}` })))}
          </>
        )}
        {!scheduling && (
          <FullRow>
            <Button type="button" variant="outlined" startIcon={<PlayArrowIcon />} onClick={run} sx={{ textTransform: 'none', fontWeight: 600, color: ACCENT, borderColor: ACCENT }}>
              Generate now
            </Button>
          </FullRow>
        )}
      </FormGrid>
    </FormDialog>
  );
}
