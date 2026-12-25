import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, Typography } from '@mui/material';
import { FormDialog, FormInput, Toast, useToast } from '../../forms';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import { PageShell, Toolbar, PageBody, DataTable, Pager, EDIT_COLOR, DELETE_COLOR } from '../../layout/PageKit';
const PRIMARY = 'var(--tl-btn-accent, var(--tl-accent, #20aab2))';
const TEXT = 'var(--tl-text-primary, #30313D)';
const TEXT_SECONDARY = 'var(--tl-text-secondary, #6B7485)';
const TEXT_MUTED = 'var(--tl-text-muted, #AAB3C0)';
const BORDER = 'var(--tl-border, #DDE3E8)';
const fontStyle = { fontFamily: 'var(--tl-font-sans, Inter, sans-serif) !important' };
const labelSx = { fontSize: 13, fontWeight: 600, color: TEXT, mb: 1, ...fontStyle };
const scrollableSx = { scrollbarWidth: 'thin', scrollbarColor: `${BORDER} transparent`, '&::-webkit-scrollbar': { width: '4px', height: '4px' }, '&::-webkit-scrollbar-track': { backgroundColor: 'transparent' }, '&::-webkit-scrollbar-thumb': { backgroundColor: BORDER, borderRadius: '4px' }, '&::-webkit-scrollbar-thumb:hover': { backgroundColor: TEXT_MUTED } };
const api = (url, opts = {}) => fetch(url, { credentials: 'include', headers: { Accept: 'application/json', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }, ...opts });
const toArr = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

function GroupFormDialog({ open, item, devices, saving, onClose, onSave }) {
  const [form, setForm] = useState({ name: '', description: '', selectedDeviceIds: [] });
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setError('');
    if (!item) { setForm({ name: '', description: '', selectedDeviceIds: [] }); return; }
    setForm({ name: item.name || '', description: item.attributes?.description || '', selectedDeviceIds: devices.filter((d) => String(d?.groupId) === String(item.id)).map((d) => String(d.id)) });
  }, [open, item, devices]);
  const setField = (key) => (value) => { setForm((c) => ({ ...c, [key]: value })); setError(''); };
  const toggleDevice = (id) => setForm((f) => ({ ...f, selectedDeviceIds: f.selectedDeviceIds.includes(id) ? f.selectedDeviceIds.filter((x) => x !== id) : [...f.selectedDeviceIds, id] }));
  const selectAllDevices = () => setForm((f) => ({ ...f, selectedDeviceIds: devices.map((d) => String(d.id)) }));
  const deselectAllDevices = () => setForm((f) => ({ ...f, selectedDeviceIds: [] }));
  const allSelected = devices.length > 0 && form.selectedDeviceIds.length === devices.length;
  const bulkBtnSx = { minWidth: 0, p: 0, fontSize: 12, fontWeight: 600, textTransform: 'none', color: PRIMARY, '&:hover': { backgroundColor: 'transparent', opacity: 0.8 }, '&.Mui-disabled': { color: TEXT_MUTED }, ...fontStyle };
  const handleSubmit = async () => {
    const cleanName = form.name.trim();
    if (!cleanName) { setError('Please enter a group name.'); return; }
    const payload = { ...(item ? { id: item.id } : {}), name: cleanName, attributes: { ...(item?.attributes || {}), description: form.description.trim() } };
    try { await onSave(payload, form.selectedDeviceIds.map(Number).filter(Number.isFinite)); } catch (e) { setError(e?.message || 'Could not save group.'); }
  };
  return (
    <FormDialog open={open} title={item ? 'Edit Group' : 'Add Group'} onClose={onClose} onSubmit={handleSubmit} submitting={saving} maxWidth="sm" paperSx={{ width: 680, maxWidth: 'calc(100% - 32px)' }} transitionDuration={0}>
      <Typography sx={labelSx}>Group Name</Typography>
      <FormInput value={form.name} onChange={setField('name')} placeholder="e.g. Lusaka Fleet..." sx={{ mb: 2 }} />
      <Typography sx={labelSx}>Description</Typography>
      <FormInput multiline rows={2} value={form.description} onChange={setField('description')} placeholder="What is this group for..." sx={{ mb: 2 }} />
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography sx={{ ...labelSx, mb: 0 }}>Units{form.selectedDeviceIds.length > 0 ? ` (${form.selectedDeviceIds.length} selected)` : ''}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Button onClick={selectAllDevices} disabled={allSelected || devices.length === 0} sx={bulkBtnSx}>Select all</Button>
          <Typography sx={{ fontSize: 12, color: TEXT_MUTED, ...fontStyle }}>|</Typography>
          <Button onClick={deselectAllDevices} disabled={form.selectedDeviceIds.length === 0} sx={bulkBtnSx}>Deselect all</Button>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 1, mb: 2, border: `1px solid ${BORDER}`, borderRadius: '10px', maxHeight: 140, overflowY: 'auto', ...scrollableSx }}>
        {devices.length === 0 ? (<Typography sx={{ fontSize: 12, color: TEXT_SECONDARY }}>No units found.</Typography>) : devices.map((d) => (
          <FormControlLabel key={d.id} control={<Checkbox checked={form.selectedDeviceIds.includes(String(d.id))} onChange={() => toggleDevice(String(d.id))} sx={{ p: 0, mr: 1, color: PRIMARY, '&.Mui-checked': { color: PRIMARY } }} />} label={d.name || d.uniqueId} sx={{ ml: 0, '& .MuiFormControlLabel-label': { fontSize: 13, fontWeight: 500, color: TEXT, ...fontStyle } }} />
        ))}
      </Box>
      {error && (<Box role="alert" sx={{ mt: 2, p: 1.25, borderRadius: '7px', backgroundColor: '#FFF1F1', color: '#DC2626', fontSize: 12, ...fontStyle }}>{error}</Box>)}
    </FormDialog>
  );
}
export default function GroupsPage() {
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
      const [gRes, devRes] = await Promise.allSettled([api('/api/groups'), api('/api/devices')]);
      if (gRes.status === 'fulfilled' && gRes.value.ok) { try { setRows(toArr(await gRes.value.json())); } catch { setRows([]); } }
      else if (gRes.status === 'fulfilled') setError('Could not load groups from the server.');
      if (devRes.status === 'fulfilled' && devRes.value.ok) { try { setDevices(toArr(await devRes.value.json())); } catch {} }
      hasLoadedRef.current = true;
    } finally { setLoading(false); inFlightRef.current = false; }
  }, []);
  useEffect(() => { loadData(); }, [loadData]);
  const countFor = useCallback((groupId) => devices.filter((d) => String(d?.groupId) === String(groupId)).length, [devices]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => !q || [r.name, r.attributes?.description].some((v) => String(v || '').toLowerCase().includes(q))).sort((a, b) => (a?.name || '').localeCompare(b?.name || ''));
  }, [rows, search]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filtered.slice(safePage * rowsPerPage, safePage * rowsPerPage + rowsPerPage);
  const openDialog = (item = null) => setDialog({ open: true, item });
  const closeDialog = () => setDialog((c) => ({ ...c, open: false }));
  const handleSave = useCallback(async (payload, selectedDeviceIds) => {
    const isEditing = Boolean(dialog.item);
    setSaving(true);
    setDialog({ open: false, item: null });
    try {
      const res = await api(isEditing ? `/api/groups/${dialog.item.id}` : '/api/groups', { method: isEditing ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      if (!res.ok) throw new Error('save failed');
      const saved = await res.json();
      const targetGroupId = saved?.id || dialog.item?.id;
      if (!isEditing && targetGroupId) await api('/api/permissions', { method: 'POST', body: JSON.stringify({ groupId: targetGroupId }) }).catch(() => null);
      if (targetGroupId) {
        const selectedSet = new Set(selectedDeviceIds.map(String));
        await Promise.all(devices.map(async (dev) => {
          const currentlyIn = String(dev?.groupId) === String(targetGroupId);
          const shouldBeIn = selectedSet.has(String(dev?.id));
          if (shouldBeIn && !currentlyIn) await api(`/api/devices/${dev.id}`, { method: 'PUT', body: JSON.stringify({ ...dev, groupId: targetGroupId }) }).catch(() => null);
          else if (!shouldBeIn && currentlyIn) await api(`/api/devices/${dev.id}`, { method: 'PUT', body: JSON.stringify({ ...dev, groupId: 0 }) }).catch(() => null);
        }));
      }
      notify(isEditing ? 'Group updated.' : 'Group added.');
      await loadData();
    } catch { notify('Could not save group.', 'error'); } finally { setSaving(false); }
  }, [dialog.item, devices, notify, loadData]);
  const handleDelete = async () => {
    if (!confirmDelete) return;
    try { const res = await api(`/api/groups/${confirmDelete.id}`, { method: 'DELETE' }); if (!res.ok) throw new Error('delete failed'); setConfirmDelete(null); notify('Group deleted.'); await loadData(); } catch { notify('Could not delete group.', 'error'); }
  };
  const columns = [
    { label: 'Group', render: (row) => row.name },
    { label: 'Description', hideOnSmall: true, render: (row) => row.attributes?.description || '—' },
    { label: 'Units', hideOnSmall: true, render: (row) => countFor(row.id) },
  ];
  return (
    <PageShell icon={FolderOutlinedIcon} title="Groups">
      <Toolbar search={search} onSearch={(value) => { setSearch(value); setPage(0); }} placeholder="Search groups" onAdd={() => openDialog()}></Toolbar>
      {error && (<Box role="alert" sx={{ px: '18px', py: 1, backgroundColor: '#FFF1F1', color: '#DC2626', fontSize: 13 }}>{error}</Box>)}
      <PageBody>
        <DataTable
          columns={columns}
          rows={pageRows}
          loading={loading}
          empty="No groups configured."
          sub={(row) => `${countFor(row.id)} units`}
          actions={() => [['Edit', EDIT_COLOR, openDialog], ['Delete', DELETE_COLOR, setConfirmDelete]]}
        />
        <Pager page={safePage} setPage={setPage} rowsPerPage={rowsPerPage} setRowsPerPage={setRowsPerPage} total={filtered.length} />
      </PageBody>
      <GroupFormDialog open={dialog.open} item={dialog.item} devices={devices} saving={saving} onClose={closeDialog} onSave={handleSave} />
      <FormDialog open={Boolean(confirmDelete)} title="Delete group?" onClose={() => setConfirmDelete(null)} onSubmit={handleDelete} submitting={false} maxWidth="xs" transitionDuration={0} submitLabel="Delete">
        <Typography sx={{ fontSize: 13, color: TEXT_SECONDARY, ...fontStyle }}>Delete “{confirmDelete?.name}”? Units in it stay on the system, they just leave the group.</Typography>
      </FormDialog>
      <Toast toast={toast} onClose={closeToast} />
    </PageShell>
  );
}
