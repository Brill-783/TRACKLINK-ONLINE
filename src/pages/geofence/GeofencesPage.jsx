import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import { Box, Paper, Typography } from '@mui/material';
import WorkspaceSplitLayout from '../../layout/WorkspaceSplitLayout';
import { devicesActions, geofencesActions } from '../../store';
import { Toast, useToast } from '../../forms/Toast';
import useConfirm from '../../forms/useConfirm';
import { effectiveUserId, isOwnGeofence, withOwner } from './ownGeofences';
import GeofenceSidebar from './GeofenceSidebar';
import GeofenceForm, { DEFAULT_ZONE_COLOR } from './GeofenceForm';
import GeofenceTable from './GeofenceTable';
import { resetGeofenceMap, setGeofenceMap } from './geofenceStore';
import fetchOrThrow from './api';
import { ensureGeofenceAlertRules, fetchLinkedDeviceIds, resolveUnitIds, syncGeofenceDevices } from './geofenceTools';
import { parseArea, typeOf } from './geo';
import GeofenceGroupDialog from './GeofenceGroupDialog';

const HIDDEN_KEY = 'tl-hidden-geofences';
const readHidden = () => {
  try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY)) || []); } catch { return new Set(); }
};

const GeofencesPage = ({ collapsed, onToggleCollapse }) => {
  const dispatch = useDispatch();
  const rootRef = useRef(null);
  const user = useSelector((state) => state.session?.user, shallowEqual);
  const items = useSelector((state) => state.geofences?.items, shallowEqual);
  const devicesById = useSelector((state) => state.devices?.items, shallowEqual) || {};
  const userId = effectiveUserId(user);
  const { toast, notify, closeToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);
  const [table, setTable] = useState(false);
  const [grouping, setGrouping] = useState(false);
  const [hidden, setHidden] = useState(readHidden);
  const [focus, setFocus] = useState({ id: null, key: null });

  const geofences = useMemo(
    () => Object.values(items || {})
      .filter((g) => isOwnGeofence(g, userId))
      .sort((a, b) => String(a.name).localeCompare(String(b.name))),
    [items, userId]
  );

  const load = useCallback(async () => {
    if (!user) return;
    const query = userId !== user.id ? `?userId=${userId}` : '';
    setLoading(true);
    setForm(null);
    dispatch(geofencesActions.refresh([]));
    try {
      const zones = await (await fetchOrThrow(`/api/geofences${query}`)).json();
      dispatch(geofencesActions.refresh(zones));
      const devices = await (await fetchOrThrow('/api/devices')).json();
      dispatch(devicesActions.refresh(devices));
    } catch (error) {
      notify('Could not load data from the server.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.id, userId, dispatch, notify]);

  useEffect(() => { load(); }, [load]);

  const setShown = (list, shown) => {
    const next = new Set(hidden);
    list.forEach((g) => (shown ? next.delete(g.id) : next.add(g.id)));
    setHidden(next);
    try { localStorage.setItem(HIDDEN_KEY, JSON.stringify([...next])); } catch { }
  };

  const focusOn = (g) => {
    setTable(false);
    setShown([g], true);
    setFocus({ id: g.id, key: Date.now() });
  };

  const change = (patch) => setForm((current) => current && { ...current, ...patch });

  const openAdd = () => {
    onToggleCollapse?.(false);
    setTable(false);
    setForm({ id: null, name: '', type: 'polygon', deviceIds: [], group: '', color: DEFAULT_ZONE_COLOR, area: null, session: 0 });
  };

  const openEdit = async (g) => {
    onToggleCollapse?.(false);
    focusOn(g);
    setForm({
      id: g.id, name: g.name || '', type: typeOf(g.area), deviceIds: [], group: g.attributes?.group || '',
      color: g.attributes?.color || DEFAULT_ZONE_COLOR, area: g.area, loading: true, session: Date.now()
    });
    const ids = await fetchLinkedDeviceIds(g.id, devicesById).catch(() => []);
    setForm((current) => (current?.id === g.id ? { ...current, deviceIds: ids, loading: false } : current));
  };

  const remove = async (g) => {
    const ok = await confirm({ title: 'Delete geofence?', message: `"${g.name}" will be removed.`, danger: true, confirmLabel: 'Delete' });
    if (!ok) return;
    try {
      await fetchOrThrow(`/api/geofences/${g.id}`, { method: 'DELETE' });
      dispatch(geofencesActions.remove(g.id));
      notify('Geofence deleted');
    } catch (error) {
      notify(error.message, 'error');
    }
  };

  const removeMany = async (list) => {
    const ok = await confirm({ title: 'Delete geofences?', message: `${list.length} geofence(s) will be removed.`, danger: true, confirmLabel: 'Delete' });
    if (!ok) return;
    let failed = 0;
    for (const g of list) {
      try {
        await fetchOrThrow(`/api/geofences/${g.id}`, { method: 'DELETE' });
        dispatch(geofencesActions.remove(g.id));
      } catch {
        failed += 1;
      }
    }
    notify(failed ? `${failed} geofence(s) could not be deleted.` : 'Geofences deleted', failed ? 'error' : undefined);
  };

  const saveGroup = async (title, list) => {
    setSaving(true);
    const done = [];
    let failed = 0;
    for (const g of list) {
      try {
        const response = await fetchOrThrow(`/api/geofences/${g.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...g, attributes: withOwner({ ...g.attributes, group: title }, userId) })
        });
        done.push(await response.json());
      } catch {
        failed += 1;
      }
    }
    if (done.length) dispatch(geofencesActions.update(done));
    setSaving(false);
    if (failed) {
      notify(`${failed} geofence(s) could not be added to the group. Please try again.`, 'error');
      return;
    }
    setForm((current) => current && (!current.id || list.some((g) => g.id === current.id) ? { ...current, group: title } : current));
    setGrouping(false);
    notify(list.length ? 'Group saved' : 'Group added. Save the geofence to keep it.');
  };

  const importFile = async (file) => {
    let zones;
    try {
      zones = [JSON.parse(await file.text())].flat().filter((z) => z?.name && parseArea(z.area));
    } catch {
      zones = [];
    }
    if (!zones.length) {
      notify('This file does not contain any valid geofences.', 'error');
      return;
    }
    let added = 0;
    let unlinked = 0;
    for (const zone of zones) {
      try {
        const attributes = { ...zone.attributes };
        delete attributes.ownerUserId;
        const response = await fetchOrThrow('/api/geofences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: zone.name, area: zone.area, attributes: withOwner(attributes, userId) })
        });
        const saved = await response.json();
        dispatch(geofencesActions.update([saved]));
        added += 1;
        const ids = resolveUnitIds([], devicesById);
        try {
          await syncGeofenceDevices(saved.id, ids, devicesById, { isNew: true });
          if (ids.length) await ensureGeofenceAlertRules(user, saved.id, ids);
        } catch {
          unlinked += 1;
        }
      } catch {
      }
    }
    const problem = added < zones.length || unlinked > 0;
    notify(
      `${added} of ${zones.length} geofence(s) imported.${unlinked ? ` ${unlinked} could not be fully set up.` : ''}`,
      problem ? 'error' : undefined
    );
  };

  const save = async () => {
    const existing = geofences.find((g) => g.id === form.id);
    const attributes = { ...(existing?.attributes || {}), color: form.color, group: form.group };
    setSaving(true);
    let stored = false;
    try {
      const response = await fetchOrThrow(existing ? `/api/geofences/${existing.id}` : '/api/geofences', {
        method: existing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(existing || {}),
          name: form.name.trim(),
          area: form.area,
          attributes: withOwner(attributes, userId)
        })
      });
      const saved = await response.json();
      stored = true;
      dispatch(geofencesActions.update([saved]));
      setForm(null);
      focusOn(saved);
      notify('Successfully saved');

      if (!existing || form.devicesChanged) {
        const ids = existing ? form.deviceIds : resolveUnitIds(form.deviceIds, devicesById);
        await syncGeofenceDevices(saved.id, ids, devicesById, { isNew: !existing });
        if (ids.length) await ensureGeofenceAlertRules(user, saved.id, ids);
      }
    } catch (error) {
      notify(stored
        ? 'Geofence saved, but device alerts could not be fully set up. Please edit it and save again.'
        : error.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const shown = useMemo(
    () => geofences.filter((g) => !hidden.has(g.id) && g.id !== form?.id),
    [geofences, hidden, form?.id]
  );

  useEffect(() => {
    setGeofenceMap({
      geofences: shown,
      focus,
      draw: form ? {
        id: `${form.id}-${form.session}`,
        mode: form.type,
        name: form.name,
        color: form.color,
        area: form.area,
        onChange: (area) => change({ area })
      } : null
    });
  }, [shown, focus, form]);

  useEffect(() => resetGeofenceMap, []);

  const actions = { geofences, hidden, setShown, onAdd: openAdd, onEdit: openEdit, onDelete: remove, onDeleteMany: removeMany, onImport: importFile, onFocus: focusOn };

  return (
    <Box ref={rootRef} sx={{ position: 'relative', width: '100%', height: '100%', minHeight: 0 }}>
      <WorkspaceSplitLayout
        collapsed={collapsed}
        onToggleCollapse={onToggleCollapse}
        expandLabel="Open geofences"
        panel={({ collapse }) => (
          <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, bgcolor: '#FFFFFF' }}>
            {form ? (
              <GeofenceForm
                form={form}
                change={change}
                devices={Object.values(devicesById)}
                groups={geofences.map((g) => g.attributes?.group)}
                saving={saving}
                onCancel={() => setForm(null)}
                onSave={save}
                onAddGroup={() => setGrouping(true)}
              />
            ) : (
              <GeofenceSidebar {...actions} loading={loading} onTable={() => setTable(true)} onClose={collapse} />
            )}
          </Box>
        )}
      />
      {form && !form.id && !form.area && (
        <Paper role="status" sx={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 1000, px: 1.5, py: 0.75, pointerEvents: 'none', whiteSpace: 'nowrap' }}>
          <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
            {form.type === 'circle' ? 'Click and drag to draw circle.' : 'Click to start drawing shape.'}
          </Typography>
        </Paper>
      )}
      {table && <GeofenceTable {...actions} area={rootRef} onBack={() => setTable(false)} />}
      {grouping && <GeofenceGroupDialog geofences={geofences} saving={saving} onClose={() => setGrouping(false)} onSave={saveGroup} />}
      {confirmDialog}
      <Toast toast={toast} onClose={closeToast} />
    </Box>
  );
};

export default GeofencesPage;
export { GeofencesPage };
