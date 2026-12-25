import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Checkbox, Chip, FormControlLabel, MenuItem, Select, Typography } from '@mui/material';
import { BRAND } from '../../brand/brand';
import { FormDialog, FormInput, Toast, useToast } from '../../forms';
import BuildOutlinedIcon from '@mui/icons-material/BuildOutlined';
import { PageShell, Toolbar, PageBody, DataTable, Pager, EDIT_COLOR, DELETE_COLOR } from '../../layout/PageKit';
const PRIMARY = BRAND.primary || '#20AAB2';
const TEXT = 'var(--tl-text-primary, #30313D)';
const TEXT_SECONDARY = 'var(--tl-text-secondary, #6B7485)';
const TEXT_MUTED = 'var(--tl-text-muted, #AAB3C0)';
const BORDER = 'var(--tl-border, #DDE3E8)';
const fontStyle = { fontFamily: 'var(--tl-font-sans, Inter, sans-serif) !important' };
const MAINTENANCE_TYPES = [
  { value: 'serviceDate', label: 'Calendar Interval (Insurance, Road Tax, Annual)' },
  { value: 'totalDistance', label: 'Odometer Mileage (Oil, Service, Tires)' },
  { value: 'hours', label: 'Engine Hours (Machinery, Generator)' },
];
const TYPE_SHORT = { serviceDate: 'Calendar', totalDistance: 'Odometer', hours: 'Engine Hours' };
const labelSx = { fontSize: 13, fontWeight: 600, color: TEXT, mb: 1, ...fontStyle };
const scrollableSx = {
  scrollbarWidth: 'thin', scrollbarColor: `${BORDER} transparent`,
  '&::-webkit-scrollbar': { width: '4px', height: '4px' },
  '&::-webkit-scrollbar-track': { backgroundColor: 'transparent' },
  '&::-webkit-scrollbar-thumb': { backgroundColor: BORDER, borderRadius: '4px' },
  '&::-webkit-scrollbar-thumb:hover': { backgroundColor: TEXT_MUTED },
};
const checkboxLabel = (label, checked, onChange) => (
  <FormControlLabel
    control={<Checkbox checked={checked} onChange={(e) => onChange(e.target.checked)} sx={{ p: 0, mr: 1, color: PRIMARY, '&.Mui-checked': { color: PRIMARY } }} />}
    label={label}
    sx={{ ml: 0, '& .MuiFormControlLabel-label': { fontSize: 13, fontWeight: 500, color: TEXT, ...fontStyle } }}
  />
);
const bulkBtnSx = { minWidth: 0, p: 0, fontSize: 12, fontWeight: 600, textTransform: 'none', color: PRIMARY, '&:hover': { backgroundColor: 'transparent', opacity: 0.8 }, '&.Mui-disabled': { color: TEXT_MUTED }, ...fontStyle };
const presetBtnSx = { height: 26, px: 1, borderRadius: '6px', fontSize: 12, fontWeight: 650, textTransform: 'none', color: PRIMARY, border: `1.5px solid ${BORDER}`, ...fontStyle };
const toISODate = (ms) => { const d = new Date(Number(ms)); return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10); };
const displayValue = (type, isStart, val) => {
  if (val === undefined || val === null || val === '') return '—';
  const num = Number(val);
  if (type === 'serviceDate' || String(type).endsWith('Time')) {
    if (isStart) { const d = new Date(num); return Number.isNaN(d.getTime()) ? String(val) : d.toISOString().slice(0, 10); }
    return `${Math.round(num / 86400000)} Days`;
  }
  if (type === 'hours') return `${(num / 3600000).toFixed(1)} Hours`;
  if (type === 'totalDistance') return `${(num / 1000).toFixed(1)} km`;
  return String(val);
};
const getDueStatus = (item, devices, positionsMap) => {
  if (!item) return { isDue: false, label: 'Active' };
  const startNum = Number(item.start || 0);
  const periodNum = Number(item.period || 0);
  if (item.type === 'serviceDate' || String(item.type).endsWith('Time')) {
    const dueTime = startNum + periodNum;
    if (dueTime > 0 && Date.now() >= dueTime) return { isDue: true, label: 'Due' };
    return { isDue: false, label: 'Active' };
  }
  const targetIds = Array.isArray(item.attributes?.deviceIds) && item.attributes.deviceIds.length > 0 ? item.attributes.deviceIds : devices.map((d) => d.id);
  if (periodNum > 0 && targetIds.length > 0) {
    const anyDue = targetIds.some((devId) => {
      const attrs = positionsMap[devId]?.attributes || {};
      const current = item.type === 'hours' ? Number(attrs.hours || 0) : Number(attrs.totalDistance || 0);
      if (!current) return false;
      return Math.max(0, current - startNum) >= periodNum;
    });
    if (anyDue) return { isDue: true, label: 'Due' };
  }
  return { isDue: false, label: 'Active' };
};
const emptyForm = () => ({ name: '', type: 'serviceDate', startValue: toISODate(Date.now()), periodValue: '365', sendEmailAlert: true, assignedDeviceIds: [], notes: '' });
function MaintenanceFormDialog({ open, item, devices, saving, onClose, onSave }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setError('');
    if (!item) { setForm(emptyForm()); return; }
    let startFormatted = item.start;
    let periodFormatted = item.period;
    if (item.type === 'totalDistance') { startFormatted = item.start ? item.start / 1000 : ''; periodFormatted = item.period ? item.period / 1000 : ''; }
    else if (item.type === 'hours') { startFormatted = item.start ? item.start / 3600000 : ''; periodFormatted = item.period ? item.period / 3600000 : ''; }
    else if (item.type === 'serviceDate') { startFormatted = item.start ? toISODate(item.start) : ''; periodFormatted = item.period ? item.period / 86400000 : ''; }
    setForm({
      name: item.name || '', type: item.type || 'serviceDate', startValue: startFormatted, periodValue: periodFormatted,
      sendEmailAlert: item.attributes?.sendEmailAlert !== false,
      assignedDeviceIds: Array.isArray(item.attributes?.deviceIds) ? item.attributes.deviceIds.map(String) : [],
      notes: item.attributes?.notes || '',
    });
  }, [open, item]);
  const setField = (key, transform = (v) => v) => (value) => { setForm((c) => ({ ...c, [key]: transform(value) })); setError(''); };
  const toggleDevice = (id) => setForm((f) => ({ ...f, assignedDeviceIds: f.assignedDeviceIds.includes(id) ? f.assignedDeviceIds.filter((x) => x !== id) : [...f.assignedDeviceIds, id] }));
  const selectAllDevices = () => setForm((f) => ({ ...f, assignedDeviceIds: devices.map((d) => String(d.id)) }));
  const deselectAllDevices = () => setForm((f) => ({ ...f, assignedDeviceIds: [] }));
  const allSelected = devices.length > 0 && form.assignedDeviceIds.length === devices.length;
  const applyPreset = (preset) => {
    if (preset === 'insurance') setForm((f) => ({ ...f, name: 'Insurance Policy Renewal', type: 'serviceDate', startValue: toISODate(Date.now()), periodValue: '365', sendEmailAlert: true, notes: 'Annual comprehensive commercial insurance renewal.' }));
    else if (preset === 'roadTax') setForm((f) => ({ ...f, name: 'Road Tax & Fitness Certificate', type: 'serviceDate', startValue: toISODate(Date.now()), periodValue: '365', sendEmailAlert: true, notes: 'Vehicle inspection certificate and road tax token.' }));
    else if (preset === 'oilService') setForm((f) => ({ ...f, name: 'Engine Oil & Filter Service', type: 'totalDistance', startValue: '0', periodValue: '5000', sendEmailAlert: true, notes: '15W-40 Full Synthetic Oil and OEM oil filter change.' }));
  };
  const handleSubmit = async () => {
    const cleanName = form.name.trim();
    if (!cleanName) { setError('Please enter a maintenance service name.'); return; }
    if (form.assignedDeviceIds.length === 0) { setError('Please select at least one vehicle for this maintenance schedule.'); return; }
    let computedStart = 0;
    let computedPeriod = 0;
    if (form.type === 'totalDistance') { computedStart = Number(form.startValue || 0) * 1000; computedPeriod = Number(form.periodValue || 0) * 1000; }
    else if (form.type === 'hours') { computedStart = Number(form.startValue || 0) * 3600000; computedPeriod = Number(form.periodValue || 0) * 3600000; }
    else { computedStart = form.startValue ? new Date(form.startValue).getTime() : Date.now(); computedPeriod = Number(form.periodValue || 0) * 86400000; }
    const payload = {
      ...(item ? { id: item.id } : {}), name: cleanName, type: form.type, start: computedStart, period: computedPeriod,
      attributes: {
        ...(item?.attributes || {}), notes: form.notes || '', sendEmailAlert: Boolean(form.sendEmailAlert),
        deviceIds: form.assignedDeviceIds.map(Number).filter(Number.isFinite), updatedAt: new Date().toISOString(),
      },
    };
    try { await onSave(payload, form.sendEmailAlert); } catch (err) { setError(err?.message || 'Could not save maintenance record.'); }
  };
  return (
    <FormDialog open={open} title={item ? 'Edit Maintenance Schedule' : 'Add Maintenance Schedule'} onClose={onClose} onSubmit={handleSubmit} submitting={saving} maxWidth="sm" paperSx={{ width: 680, maxWidth: 'calc(100% - 32px)' }} transitionDuration={0}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        <Typography sx={{ fontSize: 12, color: TEXT_SECONDARY, fontWeight: 650, ...fontStyle }}>Quick Presets:</Typography>
        <Button onClick={() => applyPreset('insurance')} sx={presetBtnSx}>+ Insurance (365d)</Button>
        <Button onClick={() => applyPreset('roadTax')} sx={presetBtnSx}>+ Road Tax (365d)</Button>
        <Button onClick={() => applyPreset('oilService')} sx={presetBtnSx}>+ Oil (5k km)</Button>
      </Box>
      <Typography sx={labelSx}>Maintenance Service Name</Typography>
      <FormInput value={form.name} onChange={setField('name')} placeholder="e.g. Engine Oil Service..." sx={{ mb: 2 }} />
      <Typography sx={labelSx}>Trigger Condition Type</Typography>
      <Select value={form.type} onChange={(e) => setField('type')(e.target.value)} fullWidth sx={{ mb: 2, borderRadius: '8px', fontSize: 13, ...fontStyle, '& fieldset': { borderColor: BORDER } }}>
        {MAINTENANCE_TYPES.map((a) => (<MenuItem key={a.value} value={a.value}>{a.label}</MenuItem>))}
      </Select>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 180 }}>
          <Typography sx={labelSx}>{form.type === 'totalDistance' ? 'Start Mileage (km)' : form.type === 'hours' ? 'Start Engine Hours (h)' : 'Start / Issue Date'}</Typography>
          <FormInput type={form.type === 'serviceDate' ? 'date' : 'number'} value={form.startValue} onChange={setField('startValue')} sx={{ mb: 2 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 180 }}>
          <Typography sx={labelSx}>{form.type === 'totalDistance' ? 'Repeat Interval (km)' : form.type === 'hours' ? 'Repeat Interval (Hours)' : 'Renewal Interval (Days)'}</Typography>
          <FormInput type="number" value={form.periodValue} onChange={setField('periodValue')} sx={{ mb: 2 }} />
        </Box>
      </Box>
      <Box sx={{ mb: 2 }}>{checkboxLabel('Send Email Alert when maintenance due date or interval is reached', form.sendEmailAlert, setField('sendEmailAlert'))}</Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography sx={{ ...labelSx, mb: 0 }}>Vehicles{form.assignedDeviceIds.length > 0 ? ` (${form.assignedDeviceIds.length} selected)` : ''}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Button onClick={selectAllDevices} disabled={allSelected || devices.length === 0} sx={bulkBtnSx}>Select all</Button>
          <Typography sx={{ fontSize: 12, color: TEXT_MUTED, ...fontStyle }}>|</Typography>
          <Button onClick={deselectAllDevices} disabled={form.assignedDeviceIds.length === 0} sx={bulkBtnSx}>Deselect all</Button>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 1, mb: 2, border: `1px solid ${BORDER}`, borderRadius: '10px', maxHeight: 140, overflowY: 'auto', ...scrollableSx }}>
        {devices.length === 0 ? (<Typography sx={{ fontSize: 12, color: TEXT_SECONDARY }}>No units found.</Typography>) : devices.map((d) => (<Box key={d.id}>{checkboxLabel(d.name || d.uniqueId, form.assignedDeviceIds.includes(String(d.id)), () => toggleDevice(String(d.id)))}</Box>))}
      </Box>
      <Typography sx={labelSx}>Instructions & Workshop Notes</Typography>
      <FormInput multiline rows={4} value={form.notes} onChange={setField('notes')} placeholder="Enter technician instructions..." sx={{ mb: 2 }} />
      {error && (<Box role="alert" sx={{ mt: 2, p: 1.25, borderRadius: '7px', backgroundColor: '#FFF1F1', color: '#DC2626', fontSize: 12, ...fontStyle }}>{error}</Box>)}
    </FormDialog>
  );
}
const StatusChip = ({ due }) => (
  <Chip label={due ? 'Due' : 'Active'} size="small" sx={{ height: '20px', fontSize: '10px', fontWeight: 650, backgroundColor: due ? '#FDE9E9' : `${PRIMARY}15`, color: due ? '#DF1B41' : PRIMARY, border: `1.5px solid ${due ? '#F7A1A1' : `${PRIMARY}40`}`, borderRadius: '4px', ...fontStyle }} />
);
const typeLabel = (row) => {
  const name = (row.name || '').toLowerCase();
  if (name.includes('insurance')) return 'Insurance';
  if (name.includes('tax') || name.includes('fitness')) return 'Road Tax';
  return TYPE_SHORT[row.type] || row.type;
};
export default function MaintenancesPage() {
  const { toast, notify, closeToast } = useToast();
  const [rows, setRows] = useState([]);
  const [devices, setDevices] = useState([]);
  const [positionsMap, setPositionsMap] = useState({});
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState({ open: false, item: null });
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const hasLoadedRef = useRef(false);
  const inFlightRef = useRef(false);
  const loadData = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (!hasLoadedRef.current) setLoading(true);
    setError('');
    try {
      const [mRes, dRes, pRes] = await Promise.allSettled([
        fetch('/api/maintenance', { credentials: 'include', headers: { Accept: 'application/json' } }),
        fetch('/api/devices', { credentials: 'include', headers: { Accept: 'application/json' } }),
        fetch('/api/positions', { credentials: 'include', headers: { Accept: 'application/json' } }),
      ]);
      if (mRes.status === 'fulfilled' && mRes.value.ok) { try { const l = await mRes.value.json(); setRows(Array.isArray(l) ? l : Object.values(l || {})); } catch { setRows([]); } }
      else if (mRes.status === 'fulfilled') { setError('Could not load maintenance schedules from the server.'); }
      if (dRes.status === 'fulfilled' && dRes.value.ok) { try { const l = await dRes.value.json(); setDevices(Array.isArray(l) ? l : Object.values(l || {})); } catch {} }
      if (pRes.status === 'fulfilled' && pRes.value.ok) { try { const l = await pRes.value.json(); const map = {}; (Array.isArray(l) ? l : Object.values(l || {})).forEach((p) => { if (p && p.deviceId != null) map[p.deviceId] = p; }); setPositionsMap(map); } catch {} }
      hasLoadedRef.current = true;
    } finally { setLoading(false); inFlightRef.current = false; }
  }, []);
  useEffect(() => { loadData(); const t = setInterval(() => loadData(), 60000); return () => clearInterval(t); }, [loadData]);
  const ensureEmailNotificationRule = useCallback(async (maintenanceId, deviceIds) => {
    try {
      const notifRes = await fetch('/api/notifications', { headers: { Accept: 'application/json' }, credentials: 'include' });
      if (!notifRes.ok) return;
      const list = await notifRes.json();
      const arr = Array.isArray(list) ? list : [];
      let maintNotif = arr.find((n) => n && n.type === 'maintenance');
      if (!maintNotif) {
        const createRes = await fetch('/api/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include', body: JSON.stringify({ type: 'maintenance', always: true, notificators: 'mail', attributes: {} }) });
        if (createRes.ok) maintNotif = await createRes.json();
      } else {
        const current = String(maintNotif.notificators || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (!current.includes('mail')) {
          current.push('mail');
          const updateRes = await fetch(`/api/notifications/${maintNotif.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include', body: JSON.stringify({ ...maintNotif, notificators: current.join(',') }) });
          if (updateRes.ok) maintNotif = await updateRes.json();
        }
      }
      if (maintNotif?.id && Array.isArray(deviceIds) && deviceIds.length > 0) {
        await Promise.all(deviceIds.map((deviceId) => fetch('/api/permissions', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include', body: JSON.stringify({ deviceId, notificationId: maintNotif.id }) }).catch(() => null)));
        await Promise.all(deviceIds.map((deviceId) => fetch('/api/permissions', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include', body: JSON.stringify({ deviceId, maintenanceId }) }).catch(() => null)));
      }
    } catch {}
  }, []);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (typeFilter && r.type !== typeFilter) return false;
      if (!q) return true;
      const devNames = (r.attributes?.deviceIds || []).map((id) => devices.find((d) => String(d.id) === String(id))?.name || '').join(' ');
      return [r.name, r.type, TYPE_SHORT[r.type] || '', devNames].some((v) => String(v).toLowerCase().includes(q));
    }).sort((a, b) => (a?.name || '').localeCompare(b?.name || ''));
  }, [rows, search, typeFilter, devices]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filtered.slice(safePage * rowsPerPage, safePage * rowsPerPage + rowsPerPage);
  const vehicleNames = (row) => {
    const ids = row.attributes?.deviceIds || [];
    const names = ids.slice(0, 3).map((id) => devices.find((d) => String(d.id) === String(id))?.name || `#${id}`);
    return names.length ? names.join(', ') + (ids.length > 3 ? ` +${ids.length - 3}` : '') : '—';
  };
  const openDialog = (item = null) => setDialog({ open: true, item });
  const closeDialog = () => setDialog((c) => ({ ...c, open: false }));
  const handleSave = useCallback(async (payload, sendEmailAlert) => {
    const isEditing = Boolean(dialog.item);
    setSaving(true);
    setDialog({ open: false, item: null });
    try {
      const res = await fetch(isEditing ? `/api/maintenance/${dialog.item.id}` : '/api/maintenance', { method: isEditing ? 'PUT' : 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error('save failed');
      const savedItem = await res.json();
      if (sendEmailAlert) await ensureEmailNotificationRule(savedItem.id, payload.attributes.deviceIds);
      else if (payload.attributes.deviceIds.length > 0) await Promise.all(payload.attributes.deviceIds.map((deviceId) => fetch('/api/permissions', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include', body: JSON.stringify({ deviceId, maintenanceId: savedItem.id }) }).catch(() => null)));
      notify(isEditing ? 'Maintenance updated.' : 'Maintenance added.');
      await loadData();
    } catch { notify('Could not save maintenance record.', 'error'); } finally { setSaving(false); }
  }, [dialog.item, notify, loadData, ensureEmailNotificationRule]);
  const handleDelete = async () => {
    if (!confirmDelete) return;
    try { const res = await fetch(`/api/maintenance/${confirmDelete.id}`, { method: 'DELETE', credentials: 'include' }); if (!res.ok) throw new Error('delete failed'); setConfirmDelete(null); notify('Maintenance deleted.'); await loadData(); } catch { notify('Could not delete maintenance schedule.', 'error'); }
  };
  const columns = [
    { label: 'Name', render: (row) => row.name },
    { label: 'Type', hideOnSmall: true, render: typeLabel },
    { label: 'Start Point', hideOnSmall: true, render: (row) => displayValue(row.type, true, row.start) },
    { label: 'Repeat Interval', hideOnSmall: true, render: (row) => displayValue(row.type, false, row.period) },
    { label: 'Vehicles', hideOnSmall: true, render: vehicleNames },
    { label: 'Status', render: (row) => <StatusChip due={getDueStatus(row, devices, positionsMap).isDue} /> },
  ];
  return (
    <PageShell icon={BuildOutlinedIcon} title="Maintenance">
      <Toolbar search={search} onSearch={(value) => { setSearch(value); setPage(0); }} placeholder="Search maintenance" onAdd={() => openDialog()}>
        <Select displayEmpty value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(0); }} renderValue={(v) => (v ? TYPE_SHORT[v] || v : 'All types')} inputProps={{ 'aria-label': 'Type' }} sx={{ height: 36, minWidth: 0, borderRadius: '10px', fontSize: 13, '& fieldset': { borderColor: BORDER } }}>
          <MenuItem value="">All types</MenuItem>
          {MAINTENANCE_TYPES.map((a) => (<MenuItem key={a.value} value={a.value}>{a.label}</MenuItem>))}
        </Select>
      </Toolbar>
      {error && (<Box role="alert" sx={{ px: '18px', py: 1, backgroundColor: '#FFF1F1', color: '#DC2626', fontSize: 13 }}>{error}</Box>)}
      <PageBody>
        <DataTable
          columns={columns}
          rows={pageRows}
          loading={loading}
          empty="No maintenance schedules configured."
          sub={(row) => `${typeLabel(row)} · ${vehicleNames(row)}`}
          actions={() => [['Edit', EDIT_COLOR, openDialog], ['Delete', DELETE_COLOR, setConfirmDelete]]}
        />
        <Pager page={safePage} setPage={setPage} rowsPerPage={rowsPerPage} setRowsPerPage={setRowsPerPage} total={filtered.length} />
      </PageBody>
      <MaintenanceFormDialog open={dialog.open} item={dialog.item} devices={devices} saving={saving} onClose={closeDialog} onSave={handleSave} />
      <FormDialog open={Boolean(confirmDelete)} title="Delete maintenance schedule?" onClose={() => setConfirmDelete(null)} onSubmit={handleDelete} submitting={false} maxWidth="xs" transitionDuration={0} submitLabel="Delete">
        <Typography sx={{ fontSize: 13, color: TEXT_SECONDARY, ...fontStyle }}>Delete “{confirmDelete?.name}”? This cannot be undone.</Typography>
      </FormDialog>
      <Toast toast={toast} onClose={closeToast} />
    </PageShell>
  );
}
