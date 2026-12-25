import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, MenuItem, Select, Typography } from '@mui/material';
import { BRAND } from '../../brand/brand';
import { FormDialog, FormInput, Toast, useToast } from '../../forms';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import { PageShell, Toolbar, PageBody, DataTable, Pager, EDIT_COLOR, DELETE_COLOR } from '../../layout/PageKit';
const TEXT = 'var(--tl-text-primary, #30313D)';
const TEXT_SECONDARY = 'var(--tl-text-secondary, #6B7485)';
const TEXT_MUTED = 'var(--tl-text-muted, #AAB3C0)';
const BORDER = 'var(--tl-border, #DDE3E8)';
const fontStyle = { fontFamily: 'var(--tl-font-sans, Inter, sans-serif) !important' };
const labelSx = { fontSize: 13, fontWeight: 600, color: TEXT, mb: 1, ...fontStyle };
const api = (url, opts = {}) => fetch(url, { credentials: 'include', headers: { Accept: 'application/json', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }, ...opts });
const toArr = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

const RELATIONSHIP_OPTIONS = ['Single', 'Married', 'Divorced', 'Widowed', 'Separated', 'Other'];
const emptyForm = () => ({ fullName: '', rfid: '', phone: '', email: '', address: '', nrcNumber: '', licenseNumber: '', licenseClass: '', licenseExpiry: '', drivingExperience: '', nextOfKin: '', nextOfKinPhone: '', relationship: '', assignedDeviceId: '', description: '', notes: '' });
function DriverFormDialog({ open, item, devices, saving, onClose, onSave }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setError('');
    if (!item) { setForm(emptyForm()); return; }
    const a = item.attributes || {};
    setForm({ fullName: item.name || a.fullName || '', rfid: a.rfid || (item.uniqueId && !String(item.uniqueId).startsWith('DRV-') ? item.uniqueId : ''), phone: a.phone || '', email: a.email || '', address: a.address || '', nrcNumber: a.nrcNumber || '', licenseNumber: a.licenseNumber || '', licenseClass: a.licenseClass || '', licenseExpiry: a.licenseExpiry || '', drivingExperience: a.drivingExperience || '', nextOfKin: a.nextOfKin || '', nextOfKinPhone: a.nextOfKinPhone || '', relationship: a.relationship || '', assignedDeviceId: '', description: a.description || '', notes: a.notes || '' });
  }, [open, item]);
  const setField = (key) => (value) => { setForm((c) => ({ ...c, [key]: value })); setError(''); };
  const handleSubmit = async () => {
    const cleanName = form.fullName.trim();
    const cleanEmail = form.email.trim();
    const manualRfid = form.rfid.trim();
    if (!cleanName) { setError('Please enter the driver full name.'); return; }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) { setError('Please enter a valid email address.'); return; }
    const payload = { ...(item ? { id: item.id } : {}), name: cleanName, uniqueId: manualRfid || (item ? item.uniqueId : `DRV-${Date.now()}`), attributes: { ...(item?.attributes || {}), ...form, fullName: cleanName, email: cleanEmail, rfid: manualRfid || undefined, ...(item ? {} : { createdAt: new Date().toISOString() }) } };
    try { await onSave(payload, form.assignedDeviceId ? Number(form.assignedDeviceId) : null, cleanName, manualRfid); } catch (e) { setError(e?.message || 'Could not save driver.'); }
  };
  return (
    <FormDialog open={open} title={item ? 'Edit Driver' : 'Add Driver'} onClose={onClose} onSubmit={handleSubmit} submitting={saving} maxWidth="sm" paperSx={{ width: 680, maxWidth: 'calc(100% - 32px)' }} transitionDuration={0}>
      <Typography sx={labelSx}>Driver Full Name</Typography>
      <FormInput value={form.fullName} onChange={setField('fullName')} placeholder="Insert driver full name..." sx={{ mb: 2 }} />
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 180 }}><Typography sx={labelSx}>RFID / Tag ID</Typography><FormInput value={form.rfid} onChange={setField('rfid')} placeholder="Enter manual tag ID or leave blank..." sx={{ mb: 2 }} /></Box>
        <Box sx={{ flex: 1, minWidth: 180 }}><Typography sx={labelSx}>Phone</Typography><FormInput value={form.phone} onChange={setField('phone')} placeholder="+260..." sx={{ mb: 2 }} /></Box>
      </Box>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 180 }}><Typography sx={labelSx}>Email</Typography><FormInput value={form.email} onChange={setField('email')} placeholder="driver@example.com" sx={{ mb: 2 }} /></Box>
        <Box sx={{ flex: 1, minWidth: 180 }}><Typography sx={labelSx}>NRC / Passport ID</Typography><FormInput value={form.nrcNumber} onChange={setField('nrcNumber')} placeholder="NRC or Passport ID..." sx={{ mb: 2 }} /></Box>
      </Box>
      <Typography sx={labelSx}>Address</Typography>
      <FormInput value={form.address} onChange={setField('address')} placeholder="Street address..." sx={{ mb: 2 }} />
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 180 }}><Typography sx={labelSx}>License ID</Typography><FormInput value={form.licenseNumber} onChange={setField('licenseNumber')} placeholder="License ID..." sx={{ mb: 2 }} /></Box>
        <Box sx={{ flex: 1, minWidth: 180 }}><Typography sx={labelSx}>License Class</Typography><FormInput value={form.licenseClass} onChange={setField('licenseClass')} placeholder="e.g. Class C, CE, PSV..." sx={{ mb: 2 }} /></Box>
      </Box>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 180 }}><Typography sx={labelSx}>License Expiry</Typography><FormInput type="date" value={form.licenseExpiry} onChange={setField('licenseExpiry')} sx={{ mb: 2 }} /></Box>
        <Box sx={{ flex: 1, minWidth: 180 }}><Typography sx={labelSx}>Driving Experience</Typography><FormInput value={form.drivingExperience} onChange={setField('drivingExperience')} placeholder="e.g. 5 Years" sx={{ mb: 2 }} /></Box>
      </Box>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 180 }}><Typography sx={labelSx}>Next of Kin</Typography><FormInput value={form.nextOfKin} onChange={setField('nextOfKin')} placeholder="Full name of emergency contact..." sx={{ mb: 2 }} /></Box>
        <Box sx={{ flex: 1, minWidth: 180 }}><Typography sx={labelSx}>Next of Kin Phone</Typography><FormInput value={form.nextOfKinPhone} onChange={setField('nextOfKinPhone')} placeholder="+260..." sx={{ mb: 2 }} /></Box>
      </Box>
      <Typography sx={labelSx}>Relationship</Typography>
      <Select value={form.relationship} onChange={(e) => setField('relationship')(e.target.value)} displayEmpty fullWidth sx={{ mb: 2, borderRadius: '8px', fontSize: 13, ...fontStyle, '& fieldset': { borderColor: BORDER } }}>
        <MenuItem value="">Select relationship...</MenuItem>
        {RELATIONSHIP_OPTIONS.map((o) => (<MenuItem key={o} value={o.toLowerCase()}>{o}</MenuItem>))}
      </Select>
      <Typography sx={labelSx}>Assigned Unit</Typography>
      <Select value={form.assignedDeviceId} onChange={(e) => setField('assignedDeviceId')(e.target.value)} displayEmpty fullWidth sx={{ mb: 2, borderRadius: '8px', fontSize: 13, ...fontStyle, '& fieldset': { borderColor: BORDER } }}>
        <MenuItem value="">No unit assigned</MenuItem>
        {devices.map((d) => (<MenuItem key={d.id} value={String(d.id)}>{d.name}</MenuItem>))}
      </Select>
      <Typography sx={labelSx}>Description</Typography>
      <FormInput multiline rows={2} value={form.description} onChange={setField('description')} placeholder="Driver responsibilities or role overview..." sx={{ mb: 2 }} />
      <Typography sx={labelSx}>Internal Notes</Typography>
      <FormInput multiline rows={2} value={form.notes} onChange={setField('notes')} placeholder="Private fleet manager notes..." sx={{ mb: 2 }} />
      {error && (<Box role="alert" sx={{ mt: 2, p: 1.25, borderRadius: '7px', backgroundColor: '#FFF1F1', color: '#DC2626', fontSize: 12, ...fontStyle }}>{error}</Box>)}
    </FormDialog>
  );
}
export default function DriversPage() {
  const { toast, notify, closeToast } = useToast();
  const [rows, setRows] = useState([]);
  const [devices, setDevices] = useState([]);
  const [search, setSearch] = useState('');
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
      const [dRes, devRes] = await Promise.allSettled([api('/api/drivers'), api('/api/devices')]);
      if (dRes.status === 'fulfilled' && dRes.value.ok) { try { setRows(toArr(await dRes.value.json())); } catch { setRows([]); } }
      else if (dRes.status === 'fulfilled') setError('Could not load drivers from the server.');
      if (devRes.status === 'fulfilled' && devRes.value.ok) { try { setDevices(toArr(await devRes.value.json())); } catch {} }
      hasLoadedRef.current = true;
    } finally { setLoading(false); inFlightRef.current = false; }
  }, []);
  useEffect(() => { loadData(); }, [loadData]);
  const deviceForDriver = useCallback((driverId) => devices.find((d) => String(d?.attributes?.driverId) === String(driverId)), [devices]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => !q || [r.name, r.uniqueId, r.attributes?.phone, r.attributes?.email, r.attributes?.licenseNumber, deviceForDriver(r.id)?.name].some((v) => String(v || '').toLowerCase().includes(q))).sort((a, b) => (a?.name || '').localeCompare(b?.name || ''));
  }, [rows, search, deviceForDriver]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filtered.slice(safePage * rowsPerPage, safePage * rowsPerPage + rowsPerPage);
  const openDialog = (item = null) => setDialog({ open: true, item });
  const closeDialog = () => setDialog((c) => ({ ...c, open: false }));
  const handleSave = useCallback(async (payload, assignedDeviceId, cleanName, manualRfid) => {
    const isEditing = Boolean(dialog.item);
    setSaving(true);
    setDialog({ open: false, item: null });
    try {
      const res = await api(isEditing ? `/api/drivers/${dialog.item.id}` : '/api/drivers', { method: isEditing ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      if (!res.ok) throw new Error('save failed');
      const saved = await res.json();
      if (!isEditing && saved?.id) await api('/api/permissions', { method: 'POST', body: JSON.stringify({ driverId: saved.id }) }).catch(() => null);
      await Promise.all(devices.map(async (dev) => {
        const currently = String(dev?.attributes?.driverId) === String(saved?.id);
        const shouldBe = assignedDeviceId && String(dev?.id) === String(assignedDeviceId);
        if (shouldBe && !currently) await api(`/api/devices/${dev.id}`, { method: 'PUT', body: JSON.stringify({ ...dev, attributes: { ...dev.attributes, driverId: saved.id, driverName: cleanName, driverUniqueId: manualRfid || saved.uniqueId } }) }).catch(() => null);
        else if (!shouldBe && currently) await api(`/api/devices/${dev.id}`, { method: 'PUT', body: JSON.stringify({ ...dev, attributes: { ...dev.attributes, driverId: null, driverName: null, driverUniqueId: null } }) }).catch(() => null);
      }));
      notify(isEditing ? 'Driver updated.' : 'Driver added.');
      await loadData();
    } catch { notify('Could not save driver.', 'error'); } finally { setSaving(false); }
  }, [dialog.item, devices, notify, loadData]);
  const handleDelete = async () => {
    if (!confirmDelete) return;
    try { const res = await api(`/api/drivers/${confirmDelete.id}`, { method: 'DELETE' }); if (!res.ok) throw new Error('delete failed'); setConfirmDelete(null); notify('Driver deleted.'); await loadData(); } catch { notify('Could not delete driver.', 'error'); }
  };
  const columns = [
    { label: 'Driver', render: (row) => row.name },
    { label: 'Phone', hideOnSmall: true, render: (row) => row.attributes?.phone || '—' },
    { label: 'License No.', hideOnSmall: true, render: (row) => row.attributes?.licenseNumber || '—' },
    { label: 'License Expiry', hideOnSmall: true, render: (row) => (row.attributes?.licenseExpiry ? new Date(row.attributes.licenseExpiry).toLocaleDateString() : '—') },
    { label: 'Assigned Unit', hideOnSmall: true, render: (row) => deviceForDriver(row.id)?.name || '—' },
  ];
  return (
    <PageShell icon={BadgeOutlinedIcon} title="Drivers">
      <Toolbar search={search} onSearch={(value) => { setSearch(value); setPage(0); }} placeholder="Search drivers" onAdd={() => openDialog()}></Toolbar>
      {error && (<Box role="alert" sx={{ px: '18px', py: 1, backgroundColor: '#FFF1F1', color: '#DC2626', fontSize: 13 }}>{error}</Box>)}
      <PageBody>
        <DataTable
          columns={columns}
          rows={pageRows}
          loading={loading}
          empty="No drivers configured."
          sub={(row) => `${row.attributes?.phone || 'No phone'} · ${deviceForDriver(row.id)?.name || 'No unit'}`}
          actions={() => [['Edit', EDIT_COLOR, openDialog], ['Delete', DELETE_COLOR, setConfirmDelete]]}
        />
        <Pager page={safePage} setPage={setPage} rowsPerPage={rowsPerPage} setRowsPerPage={setRowsPerPage} total={filtered.length} />
      </PageBody>
      <DriverFormDialog open={dialog.open} item={dialog.item} devices={devices} saving={saving} onClose={closeDialog} onSave={handleSave} />
      <FormDialog open={Boolean(confirmDelete)} title="Delete driver?" onClose={() => setConfirmDelete(null)} onSubmit={handleDelete} submitting={false} maxWidth="xs" transitionDuration={0} submitLabel="Delete">
        <Typography sx={{ fontSize: 13, color: TEXT_SECONDARY, ...fontStyle }}>Delete “{confirmDelete?.name}”? This cannot be undone.</Typography>
      </FormDialog>
      <Toast toast={toast} onClose={closeToast} />
    </PageShell>
  );
}
