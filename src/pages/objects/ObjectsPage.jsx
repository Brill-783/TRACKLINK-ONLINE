import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, IconButton, ListItemIcon, Menu, MenuItem, Typography } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import NavigationIcon from '@mui/icons-material/Navigation';
import FolderCopyOutlinedIcon from '@mui/icons-material/FolderCopyOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/Delete';
import WorkspaceSplitLayout from '../../layout/WorkspaceSplitLayout';
import WorkspacePanelHeader from '../../layout/WorkspacePanelHeader';
import * as store from '../../store';
import ObjectsList from './ObjectsList';
import { ROW_MENU } from './DeviceRow';
import ObjectsStatusTabs from './ObjectsStatusTabs';
import DeviceFormDialog from './DeviceFormDialog';
import { Toast, useToast, useConfirm } from '../../forms';
import CommandDialog from './CommandDialog';
import { getEffectiveGroupId } from './groupMembership';
import { evaluateLiveStatus } from './deviceStatus';
import { PRIMARY, PRIMARY_DARK, TEXT_SECONDARY, scrollableSx } from './objectsShared';

const THEME = 'var(--tl-btn-accent, var(--tl-accent, #20aab2))';
const UNGROUPED = 'UNGROUPED';
const RANK = { parked: 0, idling: 0, moving: 1, offline: 2, expired: 2, notConnected: 3 };
const NO_ITEMS = [];
const EMPTY_OBJ = {};

const toArray = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

const hasData = (v) =>
  Array.isArray(v) ? v.length > 0 : Boolean(v) && typeof v === 'object' && Object.keys(v).length > 0;

const firstFilled = (...candidates) => candidates.find(hasData) ?? candidates.find(Boolean);

const getJson = (url) =>
  fetch(url, { credentials: 'include', __untracked: true })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

const byName = (a, b) => {
  const x = String(a.name || '').toLowerCase();
  const y = String(b.name || '').toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
};

const shallowSame = (a, b) => {
  if (a === b) return true;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (let i = 0; i < ka.length; i += 1) {
    if (a[ka[i]] !== b[ka[i]]) return false;
  }
  return true;
};

// One status pass for every device. A device whose status did not change keeps the SAME
// object, so memoized rows skip rendering.
const useLiveInfo = (devices, positions, now) => {
  const cache = useRef(new Map());
  return useMemo(() => {
    const prev = cache.current;
    const next = new Map();
    const info = {};
    for (let i = 0; i < devices.length; i += 1) {
      const d = devices[i];
      const fresh = evaluateLiveStatus(d, positions[d.id], now);
      const old = prev.get(d.id);
      const item = old && shallowSame(old, fresh) ? old : fresh;
      next.set(d.id, item);
      info[d.id] = item;
    }
    cache.current = next;
    return info;
  }, [devices, positions, now]);
};

const buildGroups = (devices, groups, groupIdOf, statusInfo, includeEmpty) => {
  const buckets = new Map();
  groups.forEach((g) => {
    buckets.set(String(g.id), { key: `g${g.id}`, id: g.id, name: g.name || 'Unnamed group', items: [] });
  });
  const ungrouped = { key: 'ungrouped', id: undefined, name: UNGROUPED, items: [] };

  devices.forEach((d) => {
    (buckets.get(String(groupIdOf(d))) || ungrouped).items.push(d);
  });

  const finish = (b) => ({
    ...b,
    count: b.items.length,
    items: b.items
      .map((d) => ({ d, r: RANK[statusInfo[d.id]?.status] ?? 3, n: String(d.name || '').toLowerCase() }))
      .sort((a, b2) => a.r - b2.r || (a.n < b2.n ? -1 : a.n > b2.n ? 1 : 0))
      .map((x) => x.d),
  });

  const out = [...buckets.values()]
    .filter((b) => includeEmpty || b.items.length > 0)
    .sort(byName)
    .map(finish);

  if (ungrouped.items.length) out.unshift(finish(ungrouped));
  return out;
};

const ObjectsPage = ({ selectedDeviceId, onSelectDevice, collapsed, onToggleCollapse, onMenu, onBack, map }) => {
  const dispatch = useDispatch();

  const devicesRaw = useSelector((s) =>
    firstFilled(s.devices?.items, s.session?.devices, Array.isArray(s.devices) ? s.devices : undefined),
  );
  const groupsRaw = useSelector((s) =>
    firstFilled(s.groups?.items, s.session?.groups, Array.isArray(s.groups) ? s.groups : undefined),
  );
  const positionsRaw = useSelector((s) => firstFilled(s.session?.positions, s.positions?.items));
  const user = useSelector((s) => s.session?.user);
  const storeSelectedId = useSelector((s) => s.devices?.selectedId);

  const storeHasDevices = hasData(devicesRaw);
  const storeHasPositions = hasData(positionsRaw);

  const [fetched, setFetched] = useState({ devices: null });
  const [livePositions, setLivePositions] = useState(null);
  const [devicesLoaded, setDevicesLoaded] = useState(false);

  // Fallback only: used when the store has no devices yet.
  useEffect(() => {
    if (storeHasDevices) return undefined;
    let alive = true;
    let tries = 0;
    let timer;

    const run = async () => {
      const d = await getJson('/api/devices');
      if (!alive) return;
      if (Array.isArray(d) && d.length) {
        setFetched({ devices: d });
        // Put the names in the store too, so the map gets them at the same moment as the list.
        if (store.devicesActions?.refresh) dispatch(store.devicesActions.refresh(d));
      } else if (++tries < 3) {
        timer = setTimeout(run, 400);
        return;
      }
      setDevicesLoaded(true);
    };

    run();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [storeHasDevices, dispatch]);

  const devices = useMemo(() => {
    const byId = new Map();
    toArray(fetched.devices).forEach((d) => byId.set(String(d.id), d));
    toArray(devicesRaw).forEach((d) => byId.set(String(d.id), d)); // live store wins
    return [...byId.values()];
  }, [devicesRaw, fetched.devices]);

  // Only poll positions when the store has none. Live positions already arrive over the socket.
  useEffect(() => {
    if (storeHasPositions) return undefined;
    let alive = true;
    const pull = async () => {
      const list = await getJson('/api/positions');
      if (alive && Array.isArray(list) && list.length) {
        setLivePositions(Object.fromEntries(list.map((p) => [p.deviceId, p])));
      }
    };
    pull();
    const id = setInterval(pull, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [storeHasPositions]);

  const positions = useMemo(() => {
    if (storeHasPositions) {
      return Array.isArray(positionsRaw)
        ? Object.fromEntries(positionsRaw.map((p) => [p.deviceId, p]))
        : positionsRaw;
    }
    return livePositions || EMPTY_OBJ;
  }, [storeHasPositions, positionsRaw, livePositions]);

  const [serverGroups, setServerGroups] = useState(null);
  const loadGroups = useCallback(async () => {
    const list = await getJson('/api/groups');
    if (!Array.isArray(list)) return;
    setServerGroups((prev) => {
      const ids = new Set(list.map((x) => String(x.id)));
      const mineKept = (prev || []).filter((x) => !ids.has(String(x.id)) && String(x?.attributes?.ownerUserId) === String(user?.id));
      return [...list, ...mineKept];
    });
    if (store.groupsActions?.refresh) dispatch(store.groupsActions.refresh(list));
  }, [dispatch, user?.id]);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const groups = useMemo(() => {
    const all = serverGroups ?? toArray(groupsRaw);
    if (!user?.id) return [];
    return all.filter((g) => {
      const owner = g?.attributes?.ownerUserId;
      return owner != null ? String(owner) === String(user.id) : Boolean(user.administrator);
    });
  }, [serverGroups, groupsRaw, user]);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const isAdmin = Boolean(user?.administrator);
  const canManage = isAdmin || Boolean(user && !user.readonly && !user.deviceReadonly);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [showStatusTabs, setShowStatusTabs] = useState(false);
  const [groupsCollapsed, setGroupsCollapsed] = useState(false);
  const [overrides, setOverrides] = useState({});
  const [localSelected, setLocalSelected] = useState(null);
  const [topMenu, setTopMenu] = useState(null);
  const [groupMenu, setGroupMenu] = useState(null);
  const [rowMenu, setRowMenu] = useState(null);
  const [form, setForm] = useState({ open: false, device: null });
  const [command, setCommand] = useState(null);
  const [users, setUsers] = useState([]);
  const { toast, notify, closeToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();
  const [loadingUsers, setLoadingUsers] = useState(false);

  const statusInfo = useLiveInfo(devices, positions, now);

  const counts = useMemo(() => {
    const result = { all: devices.length };
    devices.forEach((d) => {
      const key = statusInfo[d.id]?.status;
      if (key) result[key] = (result[key] || 0) + 1;
    });
    return result;
  }, [devices, statusInfo]);

  const groupIdOf = useCallback((d) => getEffectiveGroupId(d, user?.id, isAdmin), [user?.id, isAdmin]);
  const query = search.trim().toLowerCase();

  const grouped = useMemo(() => {
    const filtered = devices.filter(
      (d) =>
        (status === 'all' || statusInfo[d.id]?.status === status) &&
        (!query || String(d.name || '').toLowerCase().includes(query)),
    );
    return devices.length ? buildGroups(filtered, groups, groupIdOf, statusInfo, !query && status === 'all') : [];
  }, [devices, groups, statusInfo, query, status, groupIdOf]);

  const view = useMemo(
    () =>
      grouped.map((g) => {
        const defaultOpen = !groupsCollapsed;
        const open = Boolean(query) || (overrides[g.key] ?? defaultOpen);
        return { ...g, open, items: open ? g.items : NO_ITEMS };
      }),
    [grouped, overrides, groupsCollapsed, query],
  );

  const loadUsers = useCallback(() => {
    setLoadingUsers(true);
    fetch('/api/users', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : []))
      .then(setUsers)
      .catch(() => {})
      .finally(() => setLoadingUsers(false));
  }, []);

  const groupRequest = async (method, id, body) => {
    const response = await fetch(id ? `/api/groups/${id}` : '/api/groups', {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new Error('Request failed');
    return method === 'DELETE' ? null : response.json();
  };

  const addGroup = async () => {
    setTopMenu(null);
    const name = window.prompt('New group name')?.trim();
    if (!name) return;
    try {
      const created = await groupRequest('POST', null, { name, attributes: { ownerUserId: user.id } });
      if (!isAdmin) await fetch('/api/permissions', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, groupId: created.id }) }).catch(() => {});
      setServerGroups((prev) => [...(prev || []), created]);
      loadGroups();
      notify(`Group "${created.name || name}" has been saved.`, 'success');
    } catch {
      notify('Could not create the group.', 'error');
    }
  };

  const editGroup = async (group) => {
    const current = groups.find((g) => g.id === group.id);
    const name = window.prompt('Edit group name', group.name)?.trim();
    if (!current || !name || name === group.name) return;
    try {
      const updated = await groupRequest('PUT', group.id, { ...current, name });
      setServerGroups(groups.map((g) => (g.id === group.id ? updated : g)));
      loadGroups();
      notify(`Group "${name}" has been updated.`, 'success');
    } catch {
      notify('Could not edit the group.', 'error');
    }
  };

  const deleteGroup = async (group) => {
    if (!(await confirm({ title: 'Delete group?', message: `Delete group "${group.name}"?`, danger: true, confirmLabel: 'Delete' }))) return;
    try {
      await groupRequest('DELETE', group.id);
      setServerGroups(groups.filter((g) => g.id !== group.id));
      loadGroups();
      notify(`Group "${group.name}" has been deleted.`, 'success');
    } catch {
      notify('Could not delete the group.', 'error');
    }
  };

  const deleteDevice = async (device) => {
    if (!device?.id) return;
    if (!(await confirm({ title: 'Delete unit?', message: `Delete unit "${device.name}"?`, danger: true, confirmLabel: 'Delete' }))) return;
    try {
      const response = await fetch(`/api/devices/${device.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Delete failed');
      const nextDevices = devices.filter((d) => String(d.id) !== String(device.id));
      setFetched((prev) => ({
        ...prev,
        devices: Array.isArray(prev.devices)
          ? prev.devices.filter((d) => String(d.id) !== String(device.id))
          : prev.devices,
      }));
      if (store.devicesActions?.refresh) dispatch(store.devicesActions.refresh(nextDevices));
      notify(`"${device.name}" has been deleted.`, 'success');
    } catch {
      notify('Could not delete the unit.', 'error');
    }
  };

  // Click handler: stable identity, instant highlight, and the map + store are told too.
  const selectRef = useRef(onSelectDevice);
  selectRef.current = onSelectDevice;
  const handleSelect = useCallback(
    (id) => {
      setLocalSelected(id);
      selectRef.current?.(id);
      if (store.devicesActions?.selectId) dispatch(store.devicesActions.selectId(id));
    },
    [dispatch],
  );

  const handleRowAction = (key, device) => {
    if (key === 'edit' && canManage) setForm({ open: true, device });
    else if (key === 'command') setCommand(device);
    else if (key === 'delete' && isAdmin) deleteDevice(device);
    else onMenu?.(key, device);
  };

  const handleActions = useCallback((anchor, device) => setRowMenu({ anchor, device }), []);
  const handleGroupMenu = useCallback((group, anchor) => setGroupMenu({ group, anchor }), []);
  const toggleGroup = useCallback((key, open) => setOverrides((p) => ({ ...p, [key]: open })), []);

  const toggleStatusTabs = () => {
    setShowStatusTabs((prev) => {
      if (prev) setStatus('all');
      return !prev;
    });
  };

  const toggleCollapseGroups = () => {
    setGroupsCollapsed((prev) => !prev);
    setOverrides({});
  };

  const selectedId = selectedDeviceId ?? localSelected ?? storeSelectedId ?? null;

  const renderPanel = ({ collapse }) => (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        minHeight: 0,
        bgcolor: '#FFFFFF',
      }}
    >
      <Box sx={{ borderBottom: '1px solid #E2E8F0', bgcolor: '#FFFFFF' }}>
        <WorkspacePanelHeader
          title="Objects"
          icon={<NavigationIcon sx={{ fontSize: 19 }} />}
          onBack={onBack || collapse}
          backLabel="Collapse panel"
          search={search}
          onSearchChange={setSearch}
          onFilter={toggleStatusTabs}
          filterActive={showStatusTabs}
          filterLabel={showStatusTabs ? 'Hide status filter' : 'Show status filter'}
          onMenu={(e) => setTopMenu(e.currentTarget)}
          onMore={(e) => setTopMenu(e.currentTarget)}
          onAdd={() => isAdmin && setForm({ open: true, device: null })}
        />
      </Box>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          px: '10px',
          py: '4px',
          borderBottom: '1px solid #E2E8F0',
          bgcolor: '#FFFFFF',
        }}
      >
        <IconButton
          size="small"
          aria-label={groupsCollapsed ? 'Expand all groups' : 'Collapse all groups'}
          title={groupsCollapsed ? 'Expand all groups' : 'Collapse all groups'}
          onClick={toggleCollapseGroups}
          sx={{
            p: '3px',
            borderRadius: '6px',
            color: THEME,
            bgcolor: 'transparent',
            '&:hover': { bgcolor: '#F8FAFC' },
          }}
        >
          <FolderCopyOutlinedIcon sx={{ fontSize: 17 }} />
        </IconButton>
      </Box>

      {showStatusTabs && <ObjectsStatusTabs value={status} counts={counts} onChange={setStatus} />}

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          p: '6px',
          bgcolor: '#FFFFFF',
          overscrollBehavior: 'contain',
          WebkitOverflowScrolling: 'touch',
          ...scrollableSx,
        }}
      >
        {!devices.length && !storeHasDevices && !devicesLoaded ? null : view.length ? (
          <ObjectsList
            groups={view}
            positions={positions}
            statusInfo={statusInfo}
            selectedId={selectedId}
            onToggleGroup={toggleGroup}
            onSelect={handleSelect}
            onActions={handleActions}
            onGroupMenu={handleGroupMenu}
          />
        ) : (
          <Typography sx={{ px: 1, py: 2, fontSize: 12.5, color: TEXT_SECONDARY }}>
            {devices.length ? 'No objects found.' : 'No objects yet.'}
          </Typography>
        )}
      </Box>
    </Box>
  );

  return (
    <>
      <WorkspaceSplitLayout
        collapsed={collapsed}
        onToggleCollapse={onToggleCollapse}
        panel={renderPanel}
        mapPane={map || null}
        expandLabel="Open objects"
        expandIcon={<NavigationIcon sx={{ fontSize: 18, transform: 'rotate(35deg)' }} />}
      />

      <Menu
        anchorEl={topMenu}
        open={Boolean(topMenu)}
        onClose={() => setTopMenu(null)}
        transitionDuration={0}
        slotProps={{
          paper: {
            sx: {
              borderRadius: '8px',
              minWidth: 190,
              py: 0.5,
              border: '1px solid #E2E8F0',
              boxShadow: 'none',
            },
          },
        }}
      >
        <MenuItem onClick={addGroup} sx={{ py: 1, fontSize: 13 }}>
          <ListItemIcon sx={{ minWidth: 30 }}>
            <FolderCopyOutlinedIcon sx={{ fontSize: 17, color: '#334155' }} />
          </ListItemIcon>
          Add new group
        </MenuItem>
      </Menu>

      <Menu
        anchorEl={rowMenu?.anchor}
        open={Boolean(rowMenu)}
        onClose={() => setRowMenu(null)}
        transitionDuration={0}
      >
        {ROW_MENU.filter(([, key]) => key !== 'delete' || isAdmin).map(([label, key]) => (
          <MenuItem
            key={key}
            dense
            sx={{
              fontSize: 12.5,
              color: key === 'delete' ? '#DC2626' : 'inherit',
            }}
            onClick={() => {
              const device = rowMenu?.device;
              setRowMenu(null);
              if (device) handleRowAction(key, device);
            }}
          >
            {label}
          </MenuItem>
        ))}
      </Menu>

      <Menu
        anchorEl={groupMenu?.anchor}
        open={Boolean(groupMenu)}
        onClose={() => setGroupMenu(null)}
        transitionDuration={0}
        slotProps={{
          paper: {
            sx: {
              borderRadius: '8px',
              minWidth: 165,
              border: '1px solid #E2E8F0',
              boxShadow: 'none',
            },
          },
        }}
      >
        <MenuItem
          onClick={() => {
            const g = groupMenu?.group;
            setGroupMenu(null);
            if (g) editGroup(g);
          }}
          sx={{ fontSize: 13 }}
        >
          <ListItemIcon sx={{ minWidth: 30 }}>
            <EditOutlinedIcon sx={{ fontSize: 17 }} />
          </ListItemIcon>
          Edit group
        </MenuItem>
        <MenuItem
          onClick={() => {
            const g = groupMenu?.group;
            setGroupMenu(null);
            if (g) deleteGroup(g);
          }}
          sx={{ color: '#DC2626', fontSize: 13 }}
        >
          <ListItemIcon sx={{ minWidth: 30, color: '#DC2626' }}>
            <DeleteIcon sx={{ fontSize: 17 }} />
          </ListItemIcon>
          Delete group
        </MenuItem>
      </Menu>

      {form.open && (
        <DeviceFormDialog
          open
          device={form.device}
          isAdmin={isAdmin}
          canManageDevices={canManage}
          devicesList={devices}
          accountGroups={groups}
          getGroupId={groupIdOf}
          groupMemberUserId={user?.id}
          allUsersList={users}
          loadingUsers={loadingUsers}
          onNeedUsers={loadUsers}
          primary={PRIMARY}
          primaryDark={PRIMARY_DARK}
          onNotify={notify}
          onClose={() => setForm({ open: false, device: null })}
        />
      )}

      <Toast toast={toast} onClose={closeToast} />
      {confirmDialog}

      {command && (
        <CommandDialog
          open
          device={command}
          primary={PRIMARY}
          primaryDark={PRIMARY_DARK}
          onClose={() => setCommand(null)}
        />
      )}
    </>
  );
};

export { ObjectsPage };
export default ObjectsPage;