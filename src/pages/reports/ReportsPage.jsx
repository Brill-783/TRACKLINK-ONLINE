import React, { useEffect, useState } from 'react';
import { Box, Button, Checkbox, IconButton, Menu, MenuItem, Tab, TableSortLabel, Tabs, TextField, Typography } from '@mui/material';
import LayersIcon from '@mui/icons-material/Layers';
import SettingsIcon from '@mui/icons-material/Settings';
import { Toast, useToast } from '../../forms/Toast';
import { FormDialog } from '../../forms';
import { PageShell, Toolbar, PageBody, DataTable, Pager, EDIT_COLOR, DELETE_COLOR } from '../../layout/PageKit';
import ReportFormDialog from './ReportFormDialog';
import { generate, getJson, TYPES, typeOf } from './reportTypes';
import { hasSchedule, nextSend, periodFor, readLink, removeSchedule, reportFromLink, syncSchedule } from './schedule';

const ACCENT = 'var(--tl-btn-accent, var(--tl-accent, #00bfda))';
const BORDER = '1px solid #E5E7EB';
const fieldSx = {
  '& .MuiOutlinedInput-root': { borderRadius: '10px', fontSize: 13, minHeight: 36, bgcolor: '#FFF' },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: BORDER.split(' ')[2] },
};
const primarySx = { textTransform: 'none', fontWeight: 600, borderRadius: '8px', height: 34, px: 2.25, bgcolor: ACCENT, color: '#FFF', '&:hover': { bgcolor: ACCENT, filter: 'brightness(0.94)' } };

const KEY = 'tl-saved-reports';
const COLUMNS = [
  { key: 'title', label: 'Title', value: (r) => r.title },
  { key: 'type', label: 'Type', value: (r) => typeOf(r.type).label },
  { key: 'format', label: 'Format', value: (r) => r.format },
  { key: 'devices', label: 'Devices', value: (r) => r.deviceIds.length },
  { key: 'geofences', label: 'Geofences', value: (r) => r.geofenceIds?.length || 0 },
];
const repeats = (r) => ['daily', 'weekly', 'monthly'].filter((k) => r.schedule?.[k]?.on).map((k) => k[0].toUpperCase() + k.slice(1)).join(', ');
const PLAN_COLUMNS = [
  { key: 'title', label: 'Title', value: (r) => r.title },
  { key: 'type', label: 'Type', value: (r) => typeOf(r.type).label },
  { key: 'repeats', label: 'Repeats', value: repeats },
  { key: 'next', label: 'Next send', value: (r) => (r.server?.length ? nextSend(r)?.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) || '-' : '-') },
  { key: 'emails', label: 'Recipients', value: (r) => ['You', ...(r.emails || [])].join(', ') },
  { key: 'status', label: 'Status', value: (r) => (!r.server?.length ? 'Not on server, save again' : nextSend(r) ? 'Scheduled' : 'Send time passed') },
];
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};

export default function ReportsPage() {
  const [tab, setTab] = useState(0);
  const [reports, setReports] = useState(load);
  const [devices, setDevices] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [sort, setSort] = useState({ key: 'title', dir: 'asc' });
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(20);
  const [hidden, setHidden] = useState([]);
  const [gear, setGear] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [link, setLink] = useState(() => readLink());
  const { toast, notify, closeToast } = useToast();

  useEffect(() => {
    getJson('/api/devices').then(setDevices).catch(() => notify('Could not load data', 'error'));
  }, [notify]);

  const save = (next) => {
    setReports(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };

  const onSave = async (form) => {
    setSaving(true);
    try {
      const server = hasSchedule(form) || form.server?.length ? await syncSchedule(form, typeOf(form.type).def) : [];
      const item = { ...form, server, id: form.id || Date.now() };
      save(form.id ? reports.map((r) => (r.id === form.id ? item : r)) : [...reports, item]);
      setEditing(null);
      notify(server.length ? 'Report saved and scheduled' : 'Report saved');
    } catch (e) {
      notify(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (report) => {
    setDeleting(null);
    try {
      await removeSchedule(report.server);
      save(reports.filter((r) => r.id !== report.id));
      notify('Report deleted');
    } catch (e) {
      notify(e.message, 'error');
    }
  };

  // The window must open straight from the click, before any waiting, or the browser blocks it
  const run = async (report, prepare = async () => ({ ...report, ...periodFor(report) })) => {
    const win = report.format !== 'XLS' ? window.open('', '_blank') : null;
    if (report.format !== 'XLS' && !win) return notify('Allow pop-ups to open the report', 'warning');
    notify('Generating report…', 'info');
    try {
      await generate(await prepare(), devices, win);
      notify('Report ready');
    } catch (e) {
      win?.close();
      notify(e.message, 'error');
    }
  };

  const scheduling = tab === 1;
  const columns = scheduling ? PLAN_COLUMNS : COLUMNS.filter((c) => !hidden.includes(c.key));
  const sorter = columns.find((c) => c.key === sort.key) || columns[0];
  const rows = reports
    .filter((r) => hasSchedule(r) === scheduling)
    .filter((r) => r.title.toLowerCase().includes(search.toLowerCase()) && (!typeFilter || r.type === typeFilter))
    .sort((a, b) => String(sorter.value(a)).localeCompare(String(sorter.value(b)), undefined, { numeric: true }) * (sort.dir === 'asc' ? 1 : -1));
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const current = Math.min(page, pages - 1);
  const used = TYPES.filter((t) => reports.some((r) => r.type === t.value));
  const sortBy = (key) => setSort({ key, dir: sort.key === key && sort.dir === 'asc' ? 'desc' : 'asc' });
  const tableColumns = columns.map((col) => ({
    key: col.key,
    label: <TableSortLabel active={sort.key === col.key} direction={sort.key === col.key ? sort.dir : 'asc'} onClick={() => sortBy(col.key)}>{col.label}</TableSortLabel>,
    render: col.value,
    hideOnSmall: col.key !== 'title',
  }));

  return (
    <PageShell icon={LayersIcon} title="Reports">
      <Tabs value={tab} onChange={(_, v) => { setTab(v); setPage(0); }} variant="scrollable" scrollButtons={false}
        sx={{
          flexShrink: 0, bgcolor: '#F1F4F8', borderBottom: BORDER, minHeight: 46,
          '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, fontSize: 13, px: { xs: 2, sm: 3.5 }, minHeight: 46, borderRight: BORDER },
          '& .MuiTab-root.Mui-selected': { color: ACCENT, bgcolor: '#FFFFFF' },
          '& .MuiTabs-indicator': { bgcolor: ACCENT, height: 3 },
        }}>
        <Tab label="Generate reports" />
        <Tab label="Schedule reports" />
      </Tabs>

      {link && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center', px: 2, py: 1.25, borderBottom: BORDER }}>
          <Typography sx={{ fontSize: 13.5, fontWeight: 600, mr: 'auto' }}>Your scheduled report is ready</Typography>
          <Button onClick={() => { run({ format: 'HTML' }, () => reportFromLink(link)); setLink(null); }} disabled={!devices.length} sx={primarySx}>Open report</Button>
        </Box>
      )}

      <Toolbar search={search} onSearch={(value) => { setSearch(value); setPage(0); }} onAdd={() => setEditing({})} addLabel="New report">
        <TextField select size="small" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(0); }}
          sx={{ ...fieldSx, width: { xs: 120, sm: 170 } }}
          slotProps={{ select: { displayEmpty: true, renderValue: (v) => (v ? typeOf(v).label : <Box component="span" sx={{ color: '#9CA3AF' }}>Select type...</Box>) } }}>
          <MenuItem value="">All types</MenuItem>
          {used.map((t) => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
        </TextField>
      </Toolbar>

      <PageBody>
        <DataTable
          columns={tableColumns}
          rows={rows.slice(current * perPage, (current + 1) * perPage)}
          sub={(r) => `${typeOf(r.type).label} · ${r.format}`}
          empty={search || typeFilter ? 'No reports match your search' : scheduling ? 'No scheduled reports yet. Press + to add one.' : 'No reports yet. Press + to add one.'}
          actionsHeader={!scheduling && <IconButton size="small" aria-label="Choose columns" onClick={(e) => setGear(e.currentTarget)}><SettingsIcon fontSize="small" /></IconButton>}
          actions={() => [
            ...(scheduling ? [] : [['Generate', ACCENT, (r) => run(r)]]),
            ['Edit', EDIT_COLOR, setEditing],
            ['Delete', DELETE_COLOR, setDeleting],
          ]}
        />
        <Pager page={current} setPage={setPage} rowsPerPage={perPage} setRowsPerPage={setPerPage} total={rows.length} />
      </PageBody>

      <Menu anchorEl={gear} open={Boolean(gear)} onClose={() => setGear(null)}>
        {COLUMNS.slice(1).map((col) => (
          <MenuItem key={col.key} dense onClick={() => setHidden((h) => (h.includes(col.key) ? h.filter((k) => k !== col.key) : [...h, col.key]))}>
            <Checkbox size="small" checked={!hidden.includes(col.key)} />
            {col.label}
          </MenuItem>
        ))}
      </Menu>

      <FormDialog open={Boolean(deleting)} title="Delete report?" onClose={() => setDeleting(null)} onSubmit={() => remove(deleting)} submitting={false} maxWidth="xs" transitionDuration={0} submitLabel="Delete">
        <Typography sx={{ fontSize: 13 }}>Delete “{deleting?.title}”? This cannot be undone.</Typography>
      </FormDialog>
      <ReportFormDialog mode={scheduling ? 'schedule' : 'generate'} open={Boolean(editing)} report={editing} devices={devices} saving={saving} onClose={() => setEditing(null)} onSave={onSave} onGenerate={run} />
      <Toast toast={toast} onClose={closeToast} />
    </PageShell>
  );
}