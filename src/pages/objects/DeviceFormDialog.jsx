import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  Radio,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import NearMeIcon from '@mui/icons-material/NearMe';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import { useDispatch } from 'react-redux';
import { devicesActions } from '../../store';
import { withGroupOverride } from './groupMembership';
import { FormDialog } from '../../forms';
import {
  MARKER_IMAGES,
  ARROW_PATH,
  DEFAULT_MARKER_KEY,
  getMarkerKey,
} from './markerIcons';
import { formActionsSx, formDialogSx, formPaperSx, formTabsSx } from './formStyles';
import {
  CancelButton,
  DeviceField,
  DialogHeader,
  LinkTextButton,
  OptionTile,
  PickerPanel,
  SearchBox,
  SubmitButton,
  TwoColumnGrid,
} from './FormParts';
import {
  BORDER,
  PRIMARY_RING,
  PRIMARY_SOFT,
  SURFACE,
  SURFACE_MUTED,
  TEXT,
  TEXT_SECONDARY,
  TEXT_STRONG,
  deviceLabelSx,
  formatFriendlyError,
  getDeviceCheckboxSx,
  normalizePhoneDigits,
  scrollableSx,
} from './ObjectsShared';

const EMPTY_DEVICE_FORM = {
  id: null,
  name: '',
  uniqueId: '',
  disabled: false,
  expirationTime: '',
  userIds: [],
  category: 'default',
  mapMarker: DEFAULT_MARKER_KEY,
  phone: '',
  groupId: 0,
};

const emoji = (char) => (
  <Box component="span" sx={{ fontSize: 'var(--tl-fs-panel-title)' }}>
    {char}
  </Box>
);

const UNIT_ICONS_LIST = [
  {
    key: 'default',
    label: 'Default Arrow',
    icon: <NearMeIcon sx={{ transform: 'rotate(45deg)', fontSize: 18 }} />,
  },
  { key: 'car', label: 'Car (Sedan)', icon: emoji('🚗') },
  { key: 'bike', label: 'Bike', icon: emoji('🏍️') },
  { key: 'truck', label: 'Truck', icon: emoji('🚚') },
  { key: 'suv', label: 'SUV', icon: emoji('🚙') },
  { key: 'pickup', label: 'Pickup', icon: emoji('🛻') },
  { key: 'van', label: 'Van', icon: emoji('🚐') },
  { key: 'generator', label: 'Generator', icon: emoji('⚡') },
  { key: 'plane', label: 'Plane', icon: emoji('✈️') },
  { key: 'ship', label: 'Ship', icon: emoji('🚢') },
  { key: 'semi', label: 'Semi Trailer', icon: emoji('🚛') },
  { key: 'tanker', label: 'Tanker', icon: emoji('⛽') },
  { key: 'tipper', label: 'Tipper / Dumper', icon: emoji('🏗️') },
  { key: 'bus', label: 'Bus', icon: emoji('🚌') },
];

const MARKER_CHOICES = [{ key: DEFAULT_MARKER_KEY, label: 'Default arrow' }, ...MARKER_IMAGES];

const MarkerArrow = ({ color }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block' }}>
    <path d={ARROW_PATH} fill={color} stroke="#ffffff" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

const MarkerImage = ({ item }) => {
  const scale = Math.min(1, 30 / Math.max(item.w, item.h));
  return (
    <img
      src={item.src}
      alt={item.label}
      draggable={false}
      style={{
        width: `${Math.round(item.w * scale)}px`,
        height: `${Math.round(item.h * scale)}px`,
        display: 'block',
        pointerEvents: 'none',
      }}
    />
  );
};

const smallRadioSx = (primary) => ({
  padding: 0,
  marginRight: '8px',
  color: BORDER,
  '&.Mui-checked': { color: primary },
});

const DeviceFormDialog = ({
  open,
  device,
  isAdmin,
  canManageDevices,
  devicesList,
  accountGroups,
  getGroupId,
  groupMemberUserId,
  allUsersList,
  loadingUsers,
  onNeedUsers,
  onNotify,
  primary,
  primaryDark,
  onClose,
}) => {
  const dispatch = useDispatch();
  const dateInputRef = useRef(null);
  const initialUserIdsRef = useRef(null);
  const requestRef = useRef(0);

  const [deviceData, setDeviceData] = useState(EMPTY_DEVICE_FORM);
  const [activeTab, setActiveTab] = useState(0);
  const [searchUser, setSearchUser] = useState('');
  const [searchGroup, setSearchGroup] = useState('');
  const [saving, setSaving] = useState(false);

  const tabsSx = useMemo(() => formTabsSx(primary), [primary]);

  const tabs = useMemo(
    () => [
      { key: 'main', label: 'Main' },
      ...(isAdmin ? [{ key: 'users', label: 'Users' }] : []),
      { key: 'groups', label: 'Groups' },
      { key: 'icons', label: 'Icons' },
      { key: 'markers', label: 'Markers' },
    ],
    [isAdmin],
  );
  const currentTab = tabs[activeTab]?.key || 'main';

  const isEdit = Boolean(deviceData.id);

  useEffect(() => {
    if (!open) return undefined;

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setSearchUser('');
    setSearchGroup('');
    setActiveTab(0);
    if (isAdmin) onNeedUsers?.();

    if (!device) {
      initialUserIdsRef.current = [];
      setDeviceData({ ...EMPTY_DEVICE_FORM });
      return undefined;
    }

    initialUserIdsRef.current = null;
    setDeviceData({
      id: device.id,
      name: device.name || '',
      uniqueId: isAdmin ? device.uniqueId || '' : '',
      disabled: Boolean(device.disabled),
      expirationTime: isAdmin ? device.expirationTime || '' : '',
      category: device.category || 'default',
      mapMarker: getMarkerKey(device),
      phone: isAdmin ? device.phone || '' : '',
      groupId: getGroupId(device),
      userIds: [],
    });

    if (isAdmin) {
      fetch(`/api/users?deviceId=${device.id}`, { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .then((userList) => {
          if (requestRef.current !== requestId || !Array.isArray(userList)) return;
          const assigned = userList.map((u) => u.id).filter(Boolean);
          initialUserIdsRef.current = assigned;
          setDeviceData((prev) =>
            prev.id === device.id
              ? { ...prev, userIds: Array.from(new Set([...assigned, ...(prev.userIds || [])])) }
              : prev,
          );
        })
        .catch(() => {});
    }

    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, device?.id]);

  const update = (patch) => setDeviceData((prev) => ({ ...prev, ...patch }));

  const handleClose = useCallback(
    (_, reason) => {
      if (reason === 'backdropClick' || reason === 'escapeKeyDown' || saving) return;
      requestRef.current += 1;
      onClose?.();
    },
    [onClose, saving],
  );

  const adminIds = useMemo(
    () => allUsersList.filter((u) => u?.administrator || u?.admin || u?.id === 1).map((u) => u.id),
    [allUsersList],
  );
  const filteredUsers = useMemo(() => {
    const query = searchUser.trim().toLowerCase();
    const list = !query
      ? [...allUsersList]
      : allUsersList.filter((u) =>
          [u?.email, u?.login, u?.name].some((val) => String(val || '').toLowerCase().includes(query)),
        );
    return list.sort((a, b) => {
      const aa = a?.administrator || a?.admin || a?.id === 1 ? 0 : 1;
      const bb = b?.administrator || b?.admin || b?.id === 1 ? 0 : 1;
      return aa - bb || String(a?.name || a?.email || '').localeCompare(String(b?.name || b?.email || ''));
    });
  }, [allUsersList, searchUser]);

  const filteredGroups = useMemo(() => {
    const query = searchGroup.trim().toLowerCase();
    if (!query) return accountGroups;
    return accountGroups.filter((g) => String(g?.name || '').toLowerCase().includes(query));
  }, [accountGroups, searchGroup]);

  const toggleUser = (id) =>
    setDeviceData((prev) => {
      const ids = prev.userIds || [];
      return { ...prev, userIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] };
    });

  const selectAllUsers = () =>
    setDeviceData((prev) => ({
      ...prev,
      userIds: Array.from(new Set([...(prev.userIds || []), ...filteredUsers.map((u) => u.id)])),
    }));

  const deselectAllUsers = () => {
    const ids = filteredUsers.map((u) => u.id);
    setDeviceData((prev) => ({
      ...prev,
      userIds: Array.from(new Set([...(prev.userIds || []).filter((id) => !ids.includes(id)), ...adminIds])),
    }));
  };

  const handleDateChange = (dateString) => {
    if (!dateString) {
      update({ expirationTime: '' });
      return;
    }
    const selected = new Date(dateString);
    selected.setHours(23, 59, 59, 999);
    update({ expirationTime: selected.toISOString() });
  };

  const triggerCalendarPicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    try {
      if (typeof input.showPicker === 'function') input.showPicker();
      else input.focus();
    } catch {
      input.focus();
    }
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (!canManageDevices || saving) return;

    const name = deviceData.name.replace(/\s+/g, ' ').trim();
    const imei = deviceData.uniqueId.trim();
    const phone = deviceData.phone.trim();
    const phoneDigits = normalizePhoneDigits(phone);

    if (!isEdit && !isAdmin) return;

    const fail = (title, message) => {
      setActiveTab(0);
      onNotify?.(message, 'error');
    };

    if (!name) return fail('Required Field', 'Please enter a unit name.');
    if (isAdmin && !imei) return fail('Required Field', 'Please enter an IMEI number.');

    if (isAdmin && imei) {
      const duplicate = devicesList.some(
        (d) =>
          String(d.uniqueId || '').trim().toLowerCase() === imei.toLowerCase() &&
          (!isEdit || String(d.id) !== String(deviceData.id)),
      );
      if (duplicate) return fail('Duplicate IMEI', 'The IMEI number already exists in the system.');
    }

    if (isAdmin && phoneDigits) {
      const duplicate = devicesList.some((d) => {
        if (isEdit && String(d.id) === String(deviceData.id)) return false;
        const digits = normalizePhoneDigits(d.phone);
        return digits.length > 0 && digits === phoneDigits;
      });
      if (duplicate) {
        return fail('Duplicate SIM Card', 'The SIM card number already exists in the system.');
      }
    }

    const existing = isEdit
      ? devicesList.find((d) => String(d.id) === String(deviceData.id)) || null
      : null;

    if (isEdit && !existing) {
onNotify?.('This unit is no longer available. Please refresh and try again.', 'error');
      return;
    }

    setSaving(true);
    let optimistic = false;

    try {
      let fresh = existing;
      if (isEdit) {
        try {
          const res = await fetch(`/api/devices?id=${deviceData.id}`, { credentials: 'include' });
          const list = res.ok ? await res.json() : null;
          if (Array.isArray(list) && list[0]) fresh = list[0];
        } catch {}
      }
      const mapMarker = deviceData.mapMarker || DEFAULT_MARKER_KEY;
      const nextGroupId = Number(deviceData.groupId) || 0;
      const categoryValue = deviceData.category || existing?.category || 'default';
      const baseAttributes = { ...(fresh?.attributes || existing?.attributes || {}), mapMarker, icon: categoryValue, category: categoryValue };
      const attributes = withGroupOverride({ attributes: baseAttributes }, nextGroupId, groupMemberUserId);
      const globalGroupId = Number(fresh?.groupId ?? existing?.groupId) || 0; // never change global: would affect other accounts
      const category = categoryValue;

      const payload = isAdmin
        ? {
            ...(existing || {}),
            ...(isEdit ? { id: deviceData.id } : {}),
            name,
            uniqueId: imei,
            disabled: deviceData.disabled,
            expirationTime: deviceData.expirationTime
              ? new Date(deviceData.expirationTime).toISOString()
              : undefined,
            category,
            phone: phone || undefined,
            groupId: globalGroupId,
            attributes,
          }
        : {
            ...(existing || {}),
            id: deviceData.id,
            name,
            category,
            groupId: globalGroupId,
            attributes,
          };

      if (isEdit) {
        dispatch(devicesActions.update([payload]));
        optimistic = true;
      }

      const response = await fetch(isEdit ? `/api/devices/${deviceData.id}` : '/api/devices', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const raw = isAdmin ? await response.text().catch(() => '') : '';
        throw new Error(formatFriendlyError(raw, 'Could not save the unit. Please try again.'));
      }

      const serverDevice = await response.json();
      const saved = {
        ...payload,
        ...serverDevice,
        attributes: { ...payload.attributes, ...(serverDevice?.attributes || {}), mapMarker },
      };

      dispatch(isEdit ? devicesActions.update([saved]) : devicesActions.add([saved]));

      if (isAdmin) {
        const nextIds = Array.from(new Set([...(Array.isArray(deviceData.userIds) ? deviceData.userIds : []), ...adminIds]));
        const prevIds = isEdit ? initialUserIdsRef.current : [];
        if (prevIds) {
          const toAdd = nextIds.filter((id) => !prevIds.includes(id));
          const toRemove = prevIds.filter((id) => !nextIds.includes(id) && !adminIds.includes(id));
          const send = (method, userId) =>
            fetch('/api/permissions', {
              method,
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ userId, deviceId: saved.id }),
            }).catch(() => null);
          if (toAdd.length || toRemove.length) {
            Promise.allSettled([
              ...toAdd.map((id) => send('POST', id)),
              ...toRemove.map((id) => send('DELETE', id)),
            ]);
          }
        }
      }

      requestRef.current += 1;
      setSaving(false);
      onClose?.();
onNotify?.(`"${saved.name}" has been ${isEdit ? 'updated' : 'saved'}.`, 'success');
    } catch (error) {
      if (optimistic && existing) dispatch(devicesActions.update([existing]));
      setSaving(false);
onNotify?.(formatFriendlyError(error?.message, 'Could not save the unit. Please try again.'), 'error');
    }
  };

  const renderMain = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1 }}>
      {isAdmin && (
        <Box
          onClick={() => update({ disabled: !deviceData.disabled })}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            cursor: 'pointer',
            width: 'fit-content',
          }}
        >
          <Checkbox
            checked={!deviceData.disabled}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => update({ disabled: !e.target.checked })}
            sx={getDeviceCheckboxSx(primary)}
            inputProps={{ 'aria-label': 'Active' }}
          />
          <Typography sx={deviceLabelSx}>Active</Typography>
        </Box>
      )}

      <DeviceField
        label="Name"
        required
        primary={primary}
        placeholder="Insert name..."
        value={deviceData.name}
        onChange={(e) => update({ name: e.target.value })}
      />

      {isAdmin && (
        <>
          <DeviceField
            label="IMEI"
            required
            primary={primary}
            placeholder="Insert IMEI..."
            value={deviceData.uniqueId}
            onChange={(e) => update({ uniqueId: e.target.value })}
          />
          <DeviceField
            label="SIM Phone Number"
            primary={primary}
            placeholder="+260..."
            value={deviceData.phone}
            onChange={(e) => update({ phone: e.target.value })}
          />

          <Box>
            <Typography sx={{ ...deviceLabelSx, mb: '8px' }}>Expiration date</Typography>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                minHeight: '42px',
                border: `1px solid ${BORDER}`,
                borderRadius: '10px',
                padding: '4px 14px',
                backgroundColor: deviceData.expirationTime
                  ? SURFACE
                  : 'var(--tl-surface-soft, #f4f6f8)',
                '&:hover': { borderColor: primary },
              }}
            >
              <Checkbox
                checked={Boolean(deviceData.expirationTime)}
                onChange={(e) => {
                  if (e.target.checked) triggerCalendarPicker();
                  else update({ expirationTime: '' });
                }}
                sx={getDeviceCheckboxSx(primary)}
                inputProps={{ 'aria-label': 'Enable expiration date' }}
              />
              <Box
                onClick={triggerCalendarPicker}
                sx={{
                  position: 'relative',
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  minHeight: '32px',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <Typography
                  sx={{
                    fontSize: '13.5px', lineHeight: 1.2,
                    fontWeight: 400,
                    color: deviceData.expirationTime ? TEXT : '#b4bac4',
                    pointerEvents: 'none',
                  }}
                >
                  {deviceData.expirationTime
                    ? deviceData.expirationTime.split('T')[0]
                    : 'Select expiration date...'}
                </Typography>
                <CalendarMonthIcon
                  sx={{ color: primary, fontSize: '18px', flexShrink: 0, pointerEvents: 'none' }}
                />
                <input
                  ref={dateInputRef}
                  type="date"
                  value={deviceData.expirationTime ? deviceData.expirationTime.split('T')[0] : ''}
                  onChange={(e) => handleDateChange(e.target.value)}
                  aria-label="Expiration date"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    opacity: 0,
                    cursor: 'pointer',
                    zIndex: 10,
                  }}
                />
              </Box>
            </Box>
          </Box>
        </>
      )}
    </Box>
  );

  const renderUsers = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, minHeight: 0 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <SearchBox value={searchUser} onChange={setSearchUser} primaryColor={primary} />
        {filteredUsers.length > 0 && (
          <Box sx={{ display: 'flex', gap: '12px', flexShrink: 0 }}>
            <LinkTextButton onClick={selectAllUsers} color={primary}>
              Select all
            </LinkTextButton>
            <LinkTextButton onClick={deselectAllUsers} color={TEXT_SECONDARY}>
              Deselect All
            </LinkTextButton>
          </Box>
        )}
      </Box>

      <PickerPanel>
        {loadingUsers && allUsersList.length === 0 ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 3 }}>
            <CircularProgress size={22} sx={{ color: primary }} />
          </Box>
        ) : filteredUsers.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 2, color: TEXT_SECONDARY }}>
            <Typography sx={{ fontSize: '13px', lineHeight: 1.25, fontWeight: 600 }}>
              {searchUser ? 'No matching users found.' : 'No users available.'}
            </Typography>
          </Box>
        ) : (
          <TwoColumnGrid>
            {filteredUsers.map((user) => {
              const isSuperAdmin = Boolean(user.administrator || user.admin || user.id === 1);
              const checked = isSuperAdmin || Boolean(deviceData.userIds?.includes(user.id));
              const displayName = user.name || user.email || user.login || `User #${user.id}`;
              const subInfo =
                user.email && user.name ? user.email : user.login && user.name ? user.login : '';

              return (
                <OptionTile
                  key={user.id}
                  selected={checked}
                  primary={primary}
                  onClick={() => { if (!isSuperAdmin) toggleUser(user.id); }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0, flex: 1 }}>
                    <Checkbox size="small" checked={checked} sx={smallRadioSx(primary)} />
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography
                        noWrap
                        sx={{
                          fontSize: '13px', lineHeight: 1.25,
                          color: checked ? primary : TEXT,
                          fontWeight: checked ? 600 : 400,
                        }}
                      >
                        {displayName}
                      </Typography>
                      {subInfo && (
                        <Typography
                          noWrap
                          sx={{
                            fontSize: '12px', lineHeight: 1.25,
                            color: TEXT_SECONDARY,
                            fontWeight: 400,
                          }}
                        >
                          {subInfo}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                  {isSuperAdmin && (
                    <Chip
                      label="Admin"
                      size="small"
                      sx={{
                        height: '18px',
                        fontSize: '12px', lineHeight: 1.25,
                        fontWeight: 500,
                        backgroundColor: SURFACE_MUTED,
                        color: TEXT_STRONG,
                        border: `1px solid ${BORDER}`,
                        ml: 0.5,
                      }}
                    />
                  )}
                </OptionTile>
              );
            })}
          </TwoColumnGrid>
        )}
      </PickerPanel>
    </Box>
  );

  const renderGroups = () => {
    const noneSelected = Number(deviceData.groupId) === 0;
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, minHeight: 0 }}>
        <SearchBox value={searchGroup} onChange={setSearchGroup} primaryColor={primary} />
        <PickerPanel>
          <TwoColumnGrid>
            <OptionTile
              selected={noneSelected}
              dashed
              primary={primary}
              height={{ xs: '40px', md: '42px' }}
              onClick={() => update({ groupId: 0 })}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
                <Radio size="small" checked={noneSelected} sx={smallRadioSx(primary)} />
                <Typography
                  noWrap
                  sx={{
                    fontSize: '13px', lineHeight: 1.25,
                    color: noneSelected ? primary : TEXT,
                    fontStyle: 'italic',
                    fontWeight: 400,
                  }}
                >
                  None (Ungrouped)
                </Typography>
              </Box>
            </OptionTile>

            {filteredGroups.map((group) => {
              const selected = Number(deviceData.groupId) === Number(group.id);
              return (
                <OptionTile
                  key={group.id}
                  selected={selected}
                  primary={primary}
                  height={{ xs: '40px', md: '42px' }}
                  onClick={() => update({ groupId: selected ? 0 : group.id })}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
                    <Radio size="small" checked={selected} sx={smallRadioSx(primary)} />
                    <Typography
                      noWrap
                      sx={{
                        fontSize: '13px', lineHeight: 1.25,
                        color: selected ? primary : TEXT,
                        fontWeight: selected ? 600 : 400,
                      }}
                    >
                      {group.name}
                    </Typography>
                  </Box>
                </OptionTile>
              );
            })}
          </TwoColumnGrid>
        </PickerPanel>
      </Box>
    );
  };

  const renderIcons = () => (
    <PickerPanel maxHeight={240} padding={1.2}>
      <TwoColumnGrid>
        {UNIT_ICONS_LIST.map((item) => {
          const selected = (deviceData.category || 'default') === item.key;
          return (
            <OptionTile
              key={item.key}
              selected={selected}
              primary={primary}
              height="42px"
              onClick={() => update({ category: item.key })}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, minWidth: 0 }}>
                <Box
                  sx={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '7px',
                    backgroundColor: selected ? PRIMARY_SOFT : SURFACE_MUTED,
                    border: `1px solid ${selected ? primary : BORDER}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: selected ? primary : TEXT_SECONDARY,
                    flexShrink: 0,
                  }}
                >
                  {item.icon}
                </Box>
                <Typography
                  noWrap
                  sx={{
                    fontSize: 'var(--tl-fs-label)',
                    color: selected ? primary : TEXT,
                    fontWeight: selected ? 600 : 400,
                  }}
                >
                  {item.label}
                </Typography>
              </Box>
              <Radio
                size="small"
                checked={selected}
                sx={{ padding: 0, color: BORDER, '&.Mui-checked': { color: primary } }}
              />
            </OptionTile>
          );
        })}
      </TwoColumnGrid>
    </PickerPanel>
  );

  const renderMarkers = () => (
    <PickerPanel maxHeight={260} padding={1.2}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(56px, 1fr))',
          gap: 1,
        }}
      >
        {MARKER_CHOICES.map((choice) => {
          const selected = (deviceData.mapMarker || DEFAULT_MARKER_KEY) === choice.key;
          const pick = () => update({ mapMarker: choice.key });
          return (
            <Box
              key={choice.key}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              title={choice.label}
              onClick={pick}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  pick();
                }
              }}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: selected ? `2px solid ${primary}` : `1px solid ${BORDER}`,
                borderRadius: '8px',
                backgroundColor: selected ? PRIMARY_SOFT : SURFACE,
                height: '52px',
                cursor: 'pointer',
                outline: 'none',
                '&:hover': { borderColor: primary },
                '&:focus-visible': { boxShadow: `0 0 0 2px ${PRIMARY_RING}` },
              }}
            >
              {choice.key === DEFAULT_MARKER_KEY ? (
                <MarkerArrow color={primary} />
              ) : (
                <MarkerImage item={choice} />
              )}
            </Box>
          );
        })}
      </Box>
    </PickerPanel>
  );

  const bodies = {
    main: renderMain,
    users: renderUsers,
    groups: renderGroups,
    icons: renderIcons,
    markers: renderMarkers,
  };

  return (
    <>
    <style>{`
      @media (max-width: 600px) {
        .MuiTabs-flexContainer { flex-wrap: wrap !important; }
        .MuiTabs-flexContainer .MuiTab-root {
          flex: 1 1 33.333% !important;
          max-width: 33.333% !important;
          min-width: 0 !important;
          box-sizing: border-box;
        }
        .MuiTabs-indicator { display: none !important; }
        .MuiTabs-flexContainer .MuiTab-root.Mui-selected {
          box-shadow: inset 0 -2px 0 currentColor;
        }
      }
    `}</style>
    <FormDialog
      open={open}
      title="Device"
      icon={<NearMeIcon sx={{ fontSize: 18, transform: 'rotate(45deg)' }} />}
      onClose={() => handleClose()}
      onSubmit={handleSubmit}
      submitting={saving}
      submitLabel={isEdit ? 'Update' : 'Save'}
      tabs={tabs.map((tab, index) => ({ key: index, label: tab.label }))}
      tab={activeTab}
      onTab={setActiveTab}
    >
      {bodies[currentTab]()}
    </FormDialog>
    </>
  );
};

export default DeviceFormDialog;
