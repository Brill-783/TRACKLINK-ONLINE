import React, { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Box, Button, Checkbox, IconButton, ListItemText,
  Menu, MenuItem, TextField, Tooltip, Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined';
import CloseIcon from '@mui/icons-material/Close';
import { Toast, useToast } from '../forms';
import { PageShell, Toolbar, PageBody, BrandFooter } from '../layout';
import ClientForm from './ClientForm';
import ClientConfirm from './ClientConfirm';
import { ClientCards, ClientMenu, ClientTable } from './Client';
import useClientsData from './useClientsData';
import { isImpersonating, loginAsUser, forceLogout, sendAccountEmail, startIdleSessionWatcher } from './clientSession';
import { deleteClient, saveClient, setClientDisabled, syncClientUnits } from './saveClient';
import { canAssignAdmin, canCreateClients, getCapabilities } from './clientPolicy';
import {
  ACCOUNT_DISABLED_MESSAGE, BULK_CONCURRENCY, COLUMNS, COLUMN_STORAGE_KEY, IMPERSONATED_USER_KEY, MAX_BULK, SUBSCRIPTION_EXPIRED_MESSAGE,
  createActionGuard, getGroup, isSessionAlive, isUserExpired, readHiddenColumns, runPool, toCsvCell, toDateInput,
} from './clientUtils';

const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please log in again.';

const loginGuard = createActionGuard({ max: 5, windowMs: 60000 });
const deleteGuard = createActionGuard({ max: 20, windowMs: 60000 });
const TABLE_MIN_WIDTH = 980;

const useElementWidth = (ref) => {
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1200 : window.innerWidth));

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return width;
};

const filterSx = {
  minWidth: 0,
  '& .MuiOutlinedInput-root': { height: 36, borderRadius: '10px', fontSize: 13, fontFamily: 'var(--tl-font-sans, Inter, sans-serif)', bgcolor: 'background.paper' },
};

export default function ClientsPage() {
  const currentUser = useSelector((state) => state.session?.user);
  const serverVersion = useSelector((state) => state.session?.server?.version);

  const pageRef = useRef(null);
  const compact = useElementWidth(pageRef) < TABLE_MIN_WIDTH;

  const { toast, notify, closeToast } = useToast();
  const data = useClientsData(currentUser, notify);
  const { users, deviceMap, lastLogins, ownerId, nowMs, loading } = data;

  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [deviceFilter, setDeviceFilter] = useState('');
  const [sort, setSort] = useState({ key: 'id', direction: 'asc' });
  const [selectedIds, setSelectedIds] = useState([]);
  const [hidden, setHidden] = useState(readHiddenColumns);
  const [columnAnchor, setColumnAnchor] = useState(null);
  const [unitMenu, setUnitMenu] = useState(null);
  const [rowMenu, setRowMenu] = useState(null);
  const [form, setForm] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formFields, setFormFields] = useState(null);
  const submittingRef = useRef(false);
  const deferredSearch = useDeferredValue(search);

  useEffect(() => startIdleSessionWatcher(Boolean(currentUser?.id)), [currentUser?.id]);

  useEffect(() => {
    if (isImpersonating()) return;
    try {
      window.localStorage.removeItem(IMPERSONATED_USER_KEY);
    } catch {}
  }, []);

  useEffect(() => {
    if (currentUser?.disabled) forceLogout(ACCOUNT_DISABLED_MESSAGE);
    else if (isUserExpired(currentUser)) forceLogout(SUBSCRIPTION_EXPIRED_MESSAGE);
  }, [currentUser]);

  const context = { devices: deviceMap, logins: lastLogins, currentUserId: ownerId, nowMs };
  const columns = COLUMNS.filter((c) => c.required || !hidden.includes(c.key));

  const visible = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();
    const sortContext = { devices: deviceMap, logins: lastLogins, currentUserId: ownerId, nowMs };
    const column = COLUMNS.find((c) => c.key === sort.key) || COLUMNS[0];
    const factor = sort.direction === 'asc' ? 1 : -1;

    return users
      .filter((user) => {
        if (query && ![user.name, user.email, user.phone, user.id].some((v) => String(v ?? '').toLowerCase().includes(query))) return false;
        if (groupFilter && getGroup(user) !== groupFilter) return false;
        if (deviceFilter) {
          const count = deviceMap[user.id]?.length;
          if (count === undefined || (deviceFilter === 'with' ? count === 0 : count > 0)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const x = column.sort(a, sortContext);
        const y = column.sort(b, sortContext);
        const result = typeof x === 'string' ? x.localeCompare(y) : x - y;
        return result ? result * factor : a.id - b.id;
      });
  }, [users, deviceMap, lastLogins, ownerId, nowMs, deferredSearch, groupFilter, deviceFilter, sort]);

  const selected = new Set(selectedIds);
  const selectedUsers = visible.filter((u) => selected.has(u.id));

  const toggleSelect = (id) => setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const toggleColumn = (key) => {
    const next = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key];
    setHidden(next);
    try {
      window.localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const exportCsv = () => {
    const list = selectedUsers.length ? selectedUsers : visible;
    if (!list.length) return;
    const rows = [
      columns.map((c) => toCsvCell(c.label)).join(','),
      ...list.map((u) => columns.map((c) => toCsvCell(c.text(u, context))).join(',')),
    ];
    const url = URL.createObjectURL(new Blob([`\uFEFF${rows.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `clients-${toDateInput(new Date())}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const guarded = async (task) => {
    try {
      return await task();
    } catch (error) {
      if (error?.status === 401 && !(await isSessionAlive())) forceLogout(SESSION_EXPIRED_MESSAGE);
      throw error;
    }
  };

  const runBulk = (action) => {
    const allowed = selectedUsers
      .filter((u) => {
        const caps = getCapabilities(currentUser, u);
        return action === 'delete' ? caps.canDelete : caps.canToggle;
      })
      .slice(0, MAX_BULK);
    const skipped = selectedUsers.length - allowed.length;

    if (!allowed.length) {
      notify('None of the selected clients can be changed with your account.', 'info');
      return;
    }

    const verb = { enable: 'Enable', disable: 'Disable', delete: 'Delete' }[action];
    const notes = [];
    if (action === 'delete') notes.push('They will be permanently removed from the system.');
    if (skipped) notes.push(`${skipped} selected client${skipped > 1 ? 's' : ''} will be skipped (your own account or not allowed).`);

    setConfirm({
      title: `${verb} ${allowed.length} client${allowed.length > 1 ? 's' : ''}?`,
      message: notes.join('\n'),
      confirmLabel: verb,
      danger: action !== 'enable',
      phrase: action === 'delete' ? 'DELETE' : undefined,
      onConfirm: () => guarded(async () => {
        if (action === 'delete' && !deleteGuard()) throw new Error('Too many delete actions. Wait a minute and try again.');
        const failed = await runPool(allowed, BULK_CONCURRENCY, (user) =>
          action === 'delete'
            ? deleteClient(user, currentUser)
            : setClientDisabled(user, action === 'disable', currentUser));
        setSelectedIds([]);
        await data.fetchUsers(true);
        notify(failed ? `${failed} of ${allowed.length} failed` : 'Done', failed ? 'warning' : 'success');
      }),
    });
  };

  const remove = (user) => {
    const caps = getCapabilities(currentUser, user);
    if (!caps.canDelete) {
      notify(caps.reasons.delete || 'You cannot delete this client.', 'info');
      return;
    }
    setConfirm({
      title: 'Delete client?',
      message: `${user.name || user.email} will be permanently removed. This cannot be undone.`,
      phrase: user.email || String(user.id),
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: () => guarded(async () => {
        if (!deleteGuard()) throw new Error('Too many delete actions. Wait a minute and try again.');
        await deleteClient(user, currentUser);
        data.setUsers((list) => list.filter((u) => String(u.id) !== String(user.id)));
        setSelectedIds((ids) => ids.filter((id) => String(id) !== String(user.id)));
        notify('Client deleted');
        data.fetchUsers(true);
      }),
    });
  };

  const login = (user) => {
    const caps = getCapabilities(currentUser, user);
    if (!caps.canLogin) {
      notify(caps.reasons.login || 'You cannot sign in as this client.', 'info');
      return;
    }
    setConfirm({
      title: `Login as ${user.name || user.email}?`,
      message: "You will enter this client's account. To come back, choose Logout and then Back to admin.",
      confirmLabel: 'Login',
      onConfirm: () => guarded(async () => {
        if (!loginGuard()) throw new Error('Too many login attempts. Wait a minute and try again.');
        await loginAsUser(currentUser.id, user.id);
        window.location.assign('/');
      }),
    });
  };

  const save = async (values) => {
    if (submittingRef.current) return;
    const existing = form.user ? data.usersRef.current.find((u) => String(u.id) === String(form.user.id)) || form.user : null;

    submittingRef.current = true;
    setSubmitting(true);
    setFormError('');
    setFormFields(null);
    try {
      const saved = await guarded(() => saveClient(values, existing, currentUser));
      data.setUsers((list) => (existing ? list.map((u) => (String(u.id) === String(saved.id) ? saved : u)) : [...list, saved]));
      setForm(null);
      notify(existing ? 'Changes saved' : 'Client created');

      if (!existing && values.sendEmail) {
        sendAccountEmail(saved)
          .then(() => notify(`Account email sent to ${saved.email}`))
          .catch((error) => notify(`Saved, but the email was not sent: ${error.message}`, 'warning'));
      }

      const unitsFailed = (error) => notify(`Saved, but units were not updated: ${error.message}`, 'warning');

      if (saved.administrator) {
        data.grantAllUnits(saved).catch(unitsFailed);
      } else {
        data.queueUnitJob(saved.id, async () => {
          const linked = await syncClientUnits(saved.id, values.unitIds, Boolean(existing));
          data.setUserDevices((current) => ({ ...current, [saved.id]: linked, [String(saved.id)]: linked }));
          if (existing?.administrator && linked.length) {
            notify(`Check this client's units: still linked to ${linked.length}.`, 'info');
          }
        }).catch(unitsFailed);
      }

      data.fetchUsers(true);
    } catch (error) {
      if (error?.fields) {
        setFormError('');
        setFormFields(error.fields);
      } else {
        setFormError(error?.message || 'Could not save this client. Please try again.');
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const openForm = (user) => {
    setFormError('');
    setFormFields(null);
    setForm({ user });
  };

  const openEdit = (user) => {
    const caps = getCapabilities(currentUser, user);
    if (!caps.canEdit) {
      notify(caps.reasons.edit || 'You cannot edit this client.', 'info');
      return;
    }
    openForm(user);
  };

  const listProps = {
    users: visible,
    context,
    selected,
    onSelect: toggleSelect,
    onMenu: (anchor, user) => setRowMenu({ anchor, user }),
    onEdit: openEdit,
  };

  const hasSelection = selectedUsers.length > 0;

  return (
    <Box ref={pageRef} sx={{ position: 'absolute', inset: 0, minWidth: 0 }}>
    <PageShell
      icon={PeopleAltOutlinedIcon}
      title="Clients"
      subtitle={visible.length === users.length ? `${users.length} total` : `${visible.length} of ${users.length}`}
      action={(
        <>
          <Tooltip title={hasSelection ? 'Export selected to CSV' : 'Export to CSV'}>
            <IconButton size="small" aria-label="Export to CSV" onClick={exportCsv} sx={{ border: 1, borderColor: 'divider', borderRadius: '10px', width: 36, height: 36 }}>
              <FileDownloadOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Button variant="contained" disableElevation startIcon={<AddIcon />} onClick={() => openForm(null)} disabled={!canCreateClients(currentUser)} sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '10px', height: 36, px: 1.75, fontSize: 13, fontFamily: 'var(--tl-font-sans, Inter, sans-serif)' }}>
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Add client</Box>
            <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>Add</Box>
          </Button>
        </>
      )}
      footer={(
        <BrandFooter isAdmin={Boolean(currentUser?.administrator)}>
          <span>{visible.length} of {users.length} clients{serverVersion ? ` · v${serverVersion}` : ''}</span>
        </BrandFooter>
      )}
    >
      {hasSelection ? (
        <Box
          sx={(theme) => ({
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 0.5,
            px: { xs: 1, sm: 2.5 },
            py: 0.75,
            minHeight: 52,
            borderBottom: 1,
            borderColor: 'divider',
            bgcolor: alpha(theme.palette.primary.main, 0.07),
          })}
        >
          <IconButton size="small" aria-label="Clear selection" onClick={() => setSelectedIds([])}>
            <CloseIcon fontSize="small" />
          </IconButton>
          <Typography sx={{ fontSize: 13.5, fontWeight: 600, mr: 1 }}>{selectedUsers.length} selected</Typography>
          <Button size="small" onClick={() => runBulk('enable')} sx={{ textTransform: 'none', fontWeight: 600 }}>Enable</Button>
          <Button size="small" color="inherit" onClick={() => runBulk('disable')} sx={{ textTransform: 'none', fontWeight: 600 }}>Disable</Button>
          <Button size="small" color="error" onClick={() => runBulk('delete')} sx={{ textTransform: 'none', fontWeight: 600 }}>Delete</Button>
        </Box>
      ) : (
        <Toolbar search={search} onSearch={setSearch} placeholder="Search name, email or ID">
          <TextField select size="small" value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} sx={{ ...filterSx, flex: { xs: '1 1 130px', sm: '0 0 150px' } }} slotProps={{ select: { displayEmpty: true }, htmlInput: { 'aria-label': 'Filter by role' } }}>
            <MenuItem value="">All roles</MenuItem>
            <MenuItem value="Admin">Admin</MenuItem>
            <MenuItem value="Manager">Manager</MenuItem>
            <MenuItem value="User">User</MenuItem>
          </TextField>
          <TextField select size="small" value={deviceFilter} onChange={(e) => setDeviceFilter(e.target.value)} sx={{ ...filterSx, flex: { xs: '1 1 130px', sm: '0 0 150px' } }} slotProps={{ select: { displayEmpty: true }, htmlInput: { 'aria-label': 'Filter by units' } }}>
            <MenuItem value="">All clients</MenuItem>
            <MenuItem value="with">With units</MenuItem>
            <MenuItem value="without">Without units</MenuItem>
          </TextField>
        </Toolbar>
      )}

      <PageBody>
      <Box sx={{ minHeight: '100%', bgcolor: compact ? 'action.hover' : 'transparent' }}>
        {compact ? (
          <ClientCards {...listProps} />
        ) : (
          <ClientTable
            {...listProps}
            columns={columns}
            sort={sort}
            onSort={(key) => setSort((s) => ({ key, direction: s.key === key && s.direction === 'asc' ? 'desc' : 'asc' }))}
            onSelectAll={() => setSelectedIds(selectedUsers.length === visible.length ? [] : visible.map((u) => u.id))}
            onColumns={setColumnAnchor}
            onMore={(anchor, devices) => setUnitMenu({ anchor, devices })}
          />
        )}
        {!visible.length && !loading && (
          <Box sx={{ py: 6, textAlign: 'center', fontSize: 13, color: 'text.secondary' }}>No clients found.</Box>
        )}
      </Box>
      </PageBody>
    </PageShell>

      <ClientMenu
        menu={rowMenu}
        currentUser={currentUser}
        onClose={() => setRowMenu(null)}
        onLogin={login}
        onEdit={openEdit}
        onDelete={remove}
      />

      <Menu anchorEl={columnAnchor} open={Boolean(columnAnchor)} onClose={() => setColumnAnchor(null)} slotProps={{ paper: { sx: { borderRadius: '12px' } } }}>
        {COLUMNS.filter((c) => !c.required).map((c) => (
          <MenuItem key={c.key} dense onClick={() => toggleColumn(c.key)}>
            <Checkbox size="small" checked={!hidden.includes(c.key)} tabIndex={-1} />
            <ListItemText>{c.label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>

      <Menu anchorEl={unitMenu?.anchor} open={Boolean(unitMenu)} onClose={() => setUnitMenu(null)} slotProps={{ paper: { sx: { maxHeight: 300, borderRadius: '12px' } } }}>
        {unitMenu?.devices.map((d) => (
          <MenuItem key={d.id} dense>{d.name || `Device #${d.id}`}</MenuItem>
        ))}
      </Menu>

      {form && (
        <ClientForm
          user={form.user}
          users={users}
          unitGroups={data.groupedUnitsTree}
          userUnits={(form.user && data.userDevices[form.user.id]) || []}
          submitting={submitting}
          error={formError}
          fieldErrors={formFields}
          canAssignAdmin={canAssignAdmin(currentUser)}
          onClose={() => !submitting && setForm(null)}
          onSave={save}
        />
      )}

      <ClientConfirm request={confirm} onClose={() => setConfirm(null)} />
      <Toast toast={toast} onClose={closeToast} />
    </Box>
  );
}