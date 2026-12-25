import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  IconButton,
  InputBase,
  ListItemIcon,
  Menu,
  MenuItem,
  Select,
  Typography,
} from '@mui/material';
import { shallowEqual, useDispatch, useSelector } from 'react-redux';
import NotificationsIcon from '@mui/icons-material/Notifications';
import FormatListBulletedRoundedIcon from '@mui/icons-material/FormatListBulletedRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import ClearAllRoundedIcon from '@mui/icons-material/ClearAllRounded';
import SpeedRoundedIcon from '@mui/icons-material/SpeedRounded';
import SouthRoundedIcon from '@mui/icons-material/SouthRounded';
import SearchIcon from '@mui/icons-material/Search';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/Delete';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import WorkspaceSplitLayout from '../../layout/WorkspaceSplitLayout';
import WorkspacePanelHeader from '../../layout/WorkspacePanelHeader';
import { Toast, useToast, useConfirm } from '../../forms';
import AlertFormDialog from './AlertFormDialog';
import { deleteAlert, loadAlertLog, loadAlerts, saveAlert } from './alertsApi';
import { savedAlertTitle } from './AlertTitles';
import { ALERT_TRIGGER_EVENT, clearAlertLog, getAlertLog, removeAlertLog } from './alertTrigger';
import { checkEmailRecipients } from './alertEmail';
import { refreshAlertCache, seedAlertCache } from './alertEvents';

const ACCENT = 'var(--tl-btn-accent, var(--tl-accent, #20aab2))';
const ACCENT_DARK = ACCENT;
const ACCENT_SOFT = 'color-mix(in srgb, var(--tl-btn-accent, var(--tl-accent, #20aab2)) 10%, #FFFFFF)';
const BORDER = '#E7EAEE';
const INK = '#202B38';
const MUTED = '#64748B';
const SOFT = '#F5F8FA';

const EMPTY = Object.freeze([]);
const LIST_OVERLAY_Z = 1290;
const toArray = (src) => (Array.isArray(src) ? src : src && typeof src === 'object' ? Object.values(src) : EMPTY);

const cacheRead = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return Array.isArray(v) ? v : EMPTY;
  } catch (_) { return EMPTY; }
};
const cacheWrite = (key, list) => {
  try { localStorage.setItem(key, JSON.stringify(list)); } catch (_) {}
};
const rowKey = (row, i) => String(row?.id ?? row?.eventId ?? `x${i}`);
const PAGE_SIZE = 40;

const scrollSx = {
  scrollbarWidth: 'thin',
  scrollbarColor: '#CBD5E1 transparent',
  '&::-webkit-scrollbar': { width: '6px' },
  '&::-webkit-scrollbar-track': { background: 'transparent' },
  '&::-webkit-scrollbar-thumb': { background: '#CBD5E1', borderRadius: '999px' },
  '&::-webkit-scrollbar-thumb:hover': { background: '#94A3B8' },
};

const pad = (n) => String(n).padStart(2, '0');

const formatTimestamp = (value) => {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return String(value || '');
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const normalizeEventItem = (item, devicesMap, geofencesMap, index) => {
  const attrs = item?.attributes || {};
  const deviceId = item?.deviceId ?? item?.device?.id ?? attrs.deviceId ?? null;
  const geofenceId = item?.geofenceId ?? attrs.geofenceId ?? null;
  const device = deviceId != null ? devicesMap.get(String(deviceId)) : null;
  const geofence = geofenceId != null ? geofencesMap.get(String(geofenceId)) : null;

  const typeLabel = savedAlertTitle(
    attrs.alertName || item?.alertName || item?.alertTitle || item?.name || item?.title || item?.type,
    item?.alertType || item?.type,
    item?.serverType || item?.type,
    attrs.alarm || item?.alarm,
  );

  const unitName =
    item?.deviceName ||
    item?.vehicleName ||
    device?.name ||
    device?.uniqueId ||
    (deviceId != null ? `Device ${deviceId}` : '');

  const speedVal = attrs.speed ?? item?.speed;
  const eventName = String(item?.event || '').trim();
  const zoneName = item?.geofence || geofence?.name || attrs.geofenceName || '';
  const hasSpeed = speedVal != null && speedVal !== '';
  const detailText = zoneName || (hasSpeed ? `${speedVal} kph` : eventName && eventName !== typeLabel ? eventName : '');

  const id =
    item?.id ??
    item?.eventId ??
    `${typeLabel}-${deviceId ?? 'x'}-${item?.eventTime || item?.serverTime || item?.time || index}`;

  return {
    id,
    raw: item,
    deviceId,
    typeLabel,
    unitName,
    detailText,
    timeText: formatTimestamp(
      item?.eventTime || item?.serverTime || item?.time || item?.timestamp || item?.createdAt,
    ),
    isOverspeed: /overspeed/i.test(typeLabel) || /overspeed/i.test(eventName),
    // Full event data for the map form (pinned where the event happened)
    eventType: typeLabel,
    geofenceName: zoneName,
    speed: hasSpeed ? Math.round(Number(speedVal)) : null,
    latitude: item?.latitude ?? attrs.latitude ?? null,
    longitude: item?.longitude ?? attrs.longitude ?? null,
    altitude: item?.altitude ?? attrs.altitude ?? null,
    address: item?.address || attrs.address || '',
    positionId: item?.positionId ?? attrs.positionId ?? null,
    eventTime: item?.eventTime || item?.serverTime || item?.time || item?.timestamp || item?.createdAt || null,
  };
};

const requestBackendDelete = async (urls) => {
  for (const url of urls) {
    try {
      const res = await fetch(url, { method: 'DELETE', credentials: 'include' });
      if (res.ok || res.status === 204) return true;
      if (res.status !== 404 && res.status !== 405) return false;
    } catch (_) {
      return false;
    }
  }
  return false;
};

// One row of the events list. Memoised so a new event does not re-render the other rows.
const EventRow = memo(({ item, selected, deleting, onOpen, onDelete }) => (
  <Box
    onPointerDown={(e) => onOpen(item, e, true)}
    onClick={(e) => onOpen(item, e, false)}
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      py: '6px',
      px: '8px',
      mb: '6px',
      border: `1px solid ${selected ? ACCENT : BORDER}`,
      cursor: 'pointer',
      userSelect: 'none',
      borderRadius: '12px',
      bgcolor: selected ? '#F8FAFC' : '#FFFFFF',
      '&:hover': { bgcolor: '#F8FAFC' },
      '&:hover .tl-row-delete': { opacity: 1 },
    }}
  >
    <Box
      sx={{
        width: 24,
        height: 24,
        borderRadius: '50%',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: ACCENT,
      }}
    >
      {item.isOverspeed ? (
        <SpeedRoundedIcon sx={{ fontSize: 18 }} />
      ) : (
        <SouthRoundedIcon sx={{ fontSize: 18 }} />
      )}
    </Box>

    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography noWrap sx={{ fontSize: 11.5, fontWeight: 600, color: '#334155', lineHeight: 1.3 }}>
        {item.typeLabel}
      </Typography>
      {item.unitName && (
        <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 700, color: INK, lineHeight: 1.3 }}>
          {item.unitName}
        </Typography>
      )}
      {item.detailText && (
        <Typography noWrap sx={{ fontSize: 11.5, fontWeight: 600, color: INK, lineHeight: 1.3 }}>
          {item.detailText}
        </Typography>
      )}
      <Typography noWrap sx={{ fontSize: 10.5, fontWeight: 400, color: '#94A3B8', mt: '1px', lineHeight: 1.25 }}>
        {item.timeText}
      </Typography>
    </Box>

    <IconButton
      size="small"
      className="tl-row-delete"
      title="Delete alert"
      disabled={deleting}
      onClick={(e) => onDelete(item, e)}
      aria-label="Delete alert"
      sx={{
        opacity: { xs: 0.75, sm: 0.45 },
        color: MUTED,
        flexShrink: 0,
        '&:hover': { color: ACCENT_DARK, bgcolor: ACCENT_SOFT, opacity: 1 },
      }}
    >
      {deleting ? (
        <CircularProgress size={14} color="inherit" />
      ) : (
        <DeleteOutlineRoundedIcon sx={{ fontSize: 16 }} />
      )}
    </IconButton>
  </Box>
));

const getRuleDeviceCount = (rule, totalDevices) => {
  if (typeof rule?.deviceCount === 'number') return rule.deviceCount;
  if (Array.isArray(rule?.deviceIds)) return rule.deviceIds.length;
  if (Array.isArray(rule?.devices)) return rule.devices.length;
  if (rule?.allDevices) return totalDevices;
  return 0;
};

const AlertsPage = ({
  alerts = EMPTY,
  events = EMPTY,
  devices = EMPTY,
  geofences = EMPTY,
  selectedId,
  onSelect,
  onBack,
  onSaveAlert,
  onDeleteAlert,
  onClearAlerts,
  collapsed,
  onToggleCollapse,
  map,
}) => {
  const dispatch = useDispatch();
  const rootRef = useRef(null);

  const storeEvents = useSelector(
    (st) => toArray(st?.events?.items || st?.events?.list || st?.alerts?.events || st?.session?.events),
    shallowEqual,
  );
  const storeDevices = useSelector((st) => toArray(st?.devices?.items || st?.devices?.byId), shallowEqual);
  const storeGeofences = useSelector((st) => toArray(st?.geofences?.items || st?.geofences?.byId), shallowEqual);
  const sessionUserId = useSelector((st) => st?.session?.user?.id ?? null);

  const allDevices = devices.length ? devices : storeDevices;
  const allGeofences = geofences.length ? geofences : storeGeofences;

  const devicesMap = useMemo(() => {
    const mapObj = new Map();
    for (let i = 0; i < allDevices.length; i += 1) {
      const d = allDevices[i];
      if (d?.id != null) mapObj.set(String(d.id), d);
      if (d?.deviceId != null) mapObj.set(String(d.deviceId), d);
    }
    return mapObj;
  }, [allDevices]);

  const geofencesMap = useMemo(() => {
    const mapObj = new Map();
    for (let i = 0; i < allGeofences.length; i += 1) {
      const g = allGeofences[i];
      if (g?.id != null) mapObj.set(String(g.id), g);
    }
    return mapObj;
  }, [allGeofences]);

  const sourceActivity = useMemo(() => {
    if (events.length > 0) return events;
    if (storeEvents.length > 0) return storeEvents;
    if (alerts.length > 0 && alerts[0]?.eventTime) return alerts;
    return [];
  }, [events, storeEvents, alerts]);

  const rulesKey = `tl_alert_rules_${sessionUserId ?? 'x'}`;
  const historyKey = `tl_alert_history_${sessionUserId ?? 'x'}`;
  // Rules and history start from the saved copy, so the list is already full on the first paint.
  const [rulesList, setRulesList] = useState(() => cacheRead(rulesKey));
  const [removed, setRemoved] = useState(() => new Set());
  const [liveItems, setLiveItems] = useState(EMPTY);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [listView, setListView] = useState(false);
  const [overlayRect, setOverlayRect] = useState(null);
  const [listSearch, setListSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [deviceFilter, setDeviceFilter] = useState('');
  const [selectedRuleIds, setSelectedRuleIds] = useState(() => new Set());
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [rowMenu, setRowMenu] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogKey, setDialogKey] = useState(0);
  const [editingRule, setEditingRule] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [clearingAll, setClearingAll] = useState(false);

  const { toast, notify, closeToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const [logTick, setLogTick] = useState(0);
  const [history, setHistory] = useState(() => cacheRead(historyKey));
  const [historyReady, setHistoryReady] = useState(history.length > 0);

  const loadHistory = useCallback(async () => {
    try {
      const list = await loadAlertLog();
      setHistory(list);
      setHistoryReady(true);
      cacheWrite(historyKey, list.slice(0, 200));
    } catch (err) {
      console.warn('[alerts] history load failed', err);
      setHistoryReady(true);
    }
  }, [historyKey]);

  useEffect(() => {
    if (sessionUserId != null) loadHistory();
  }, [sessionUserId, loadHistory]);

  // Computed during render (no effect + extra render), so new events show in the same frame.
  const activityItems = useMemo(() => {
    const seenIds = new Set();
    const merged = [];
    [...liveItems, ...getAlertLog(), ...history, ...(rulesList.length ? EMPTY : sourceActivity)].forEach((row, i) => {
      // ACCOUNT ISOLATION: an alert only shows if its device belongs to this
      // logged-in account. Other users' devices/alerts are dropped here,
      // even if the server log contains them. Admin sees all own devices.
      const rowUserId = row?.userId ?? row?.attributes?.userId ?? null;
      if (rowUserId != null && sessionUserId != null && String(rowUserId) !== String(sessionUserId)) return;
      const rowDeviceId = row?.deviceId ?? row?.device?.id ?? row?.attributes?.deviceId ?? null;
      if (rowDeviceId == null || !devicesMap.has(String(rowDeviceId))) return;
      const key = rowKey(row, i);
      if (seenIds.has(key) || removed.has(key)) return;
      seenIds.add(key);
      merged.push(row);
    });
    merged.sort(
      (a, b) =>
        new Date(b?.eventTime || b?.serverTime || 0).getTime() -
        new Date(a?.eventTime || a?.serverTime || 0).getTime(),
    );
    return merged.slice(0, 200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceActivity, history, logTick, rulesList.length, liveItems, removed, devicesMap, sessionUserId]);

  const reloadRules = useCallback(async () => {
    setRulesLoading(true);
    try {
      const list = await loadAlerts();
      setRulesList(list);
      cacheWrite(rulesKey, list);
      seedAlertCache(sessionUserId, list); // the alert engine reuses this, no second request
    } catch (err) {
      notify(err?.message || 'Could not load alerts.', 'error');
    } finally {
      setRulesLoading(false);
    }
  }, [notify, rulesKey, sessionUserId]);

  const firstUser = useRef(true);
  useEffect(() => {
    if (firstUser.current) firstUser.current = false;
    else setRulesList(cacheRead(rulesKey));
    reloadRules();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionUserId]);

  useLayoutEffect(() => {
    if (!listView) return undefined;
    const measure = () => {
      const r = rootRef.current?.getBoundingClientRect();
      if (r) setOverlayRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [listView]);

  useEffect(() => {
    const bumpLog = () => setLogTick((t) => t + 1);
    const handleLiveAlert = (e) => {
      const p = e?.detail;
      if (!p || typeof p !== 'object') return;
      const entry = {
        id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: p.name || p.alertTitle || p.type || 'Alert',
        deviceId: p.deviceId ?? null,
        deviceName: p.deviceName || '',
        event: p.event || '',
        geofence: p.geofenceName || '',
        latitude: p.latitude ?? null, longitude: p.longitude ?? null,
        altitude: p.altitude ?? null, address: p.address || '',
        positionId: p.positionId ?? null,
        attributes: { speed: p.speed ?? null },
        eventTime: new Date().toISOString(),
      };
      setLiveItems((prev) => [entry, ...prev].slice(0, 50));
    };
    window.addEventListener(ALERT_TRIGGER_EVENT, bumpLog);
    window.addEventListener('tl:alert-toast', handleLiveAlert);
    window.addEventListener('tracklink:alert', handleLiveAlert);
    return () => {
      window.removeEventListener(ALERT_TRIGGER_EVENT, bumpLog);
      window.removeEventListener('tl:alert-toast', handleLiveAlert);
      window.removeEventListener('tracklink:alert', handleLiveAlert);
    };
  }, []);

  const openDialog = useCallback((rule) => {
    setEditingRule(rule || null);
    setDialogKey((k) => k + 1);
    setDialogOpen(true);
  }, []);

  const openAddRuleForm = useCallback((e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    openDialog(null);
  }, [openDialog]);

  // Mouse: open on pointerdown (about 100 ms sooner than click). Touch/pen: on click, so scrolling never opens it.
  const firedRef = useRef(0);
  const openEventOnMap = useCallback((item, e, isDown) => {
    if (e.target?.closest?.('.tl-row-delete')) return;
    if (isDown) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      firedRef.current = Date.now();
    } else if (Date.now() - firedRef.current < 600) {
      return;
    }
    // Show the form where the event happened. Do NOT select/zoom the vehicle marker.
    window.dispatchEvent(new CustomEvent('tl:event-map-popup', { detail: item }));
  }, []);

  // Draw more rows as the list is scrolled, so the first paint only renders what is visible.
  const onListScroll = useCallback((e) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 400) {
      setVisibleCount((c) => (c < 200 ? c + PAGE_SIZE : c));
    }
  }, []);

  // Warm positions + addresses for the newest events, so the click needs no network.
  // (Old prefetch removed: it ran its own request after an extra render.)
  useEffect(() => {
    const prefetch = window.__TL_PREFETCH_EVENTS__;
    if (typeof prefetch !== 'function' || !activityItems.length) return;
    prefetch(
      activityItems.slice(0, 30).map((x) => ({
        ...x,
        positionId: x?.positionId ?? x?.attributes?.positionId ?? null,
      })),
    );
  }, [activityItems]);

  const query = search.trim().toLowerCase();

  const normalizedActivity = useMemo(() => {
    const list = activityItems.map((item, idx) =>
      normalizeEventItem(item, devicesMap, geofencesMap, idx),
    );
    if (!query) return list;
    return list.filter(
      (item) =>
        item.typeLabel.toLowerCase().includes(query) ||
        item.unitName.toLowerCase().includes(query) ||
        item.detailText.toLowerCase().includes(query) ||
        item.timeText.toLowerCase().includes(query),
    );
  }, [activityItems, devicesMap, geofencesMap, query]);

  const ruleTypes = useMemo(() => {
    const set = new Set();
    rulesList.forEach((r) => {
      if (r?.type) set.add(String(r.type));
    });
    return [...set];
  }, [rulesList]);

  const filteredListRules = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return rulesList.filter((rule, idx) => {
      const name = String(rule?.name || rule?.title || rule?.type || `Alert ${idx + 1}`);
      const type = String(rule?.type || '');
      const count = getRuleDeviceCount(rule, allDevices.length);
      if (typeFilter && type !== typeFilter) return false;
      if (deviceFilter === 'with' && count <= 0) return false;
      if (deviceFilter === 'without' && count > 0) return false;
      if (!q) return true;
      return name.toLowerCase().includes(q) || type.toLowerCase().includes(q);
    });
  }, [rulesList, listSearch, typeFilter, deviceFilter, allDevices.length]);

  const totalPages = Math.max(1, Math.ceil(filteredListRules.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);
  const pagedRules = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredListRules.slice(start, start + rowsPerPage);
  }, [filteredListRules, currentPage, rowsPerPage]);

  const handleDeleteOne = useCallback(
    async (item, event) => {
      event?.stopPropagation?.();
      if (deletingId != null || clearingAll) return;

      const targetId = item.id;
      setDeletingId(targetId);
      removeAlertLog(targetId);
      setHistory((prev) => prev.filter((row) => String(row?.id) !== String(targetId)));
      setRemoved((prev) => new Set(prev).add(String(targetId)));
      setLogTick((t) => t + 1);
      try {
        dispatch({ type: 'events/removeEvent', payload: targetId });
      } catch (_) {}

      try {
        if (typeof onDeleteAlert === 'function') {
          await onDeleteAlert(item.raw ?? item);
        } else if (targetId != null && !/^(live|evt)-/.test(String(targetId))) {
          await requestBackendDelete([
            `/api/events/${encodeURIComponent(targetId)}`,
            `/api/alerts/${encodeURIComponent(targetId)}`,
          ]);
        }
      } finally {
        setDeletingId(null);
      }
    },
    [deletingId, clearingAll, dispatch, onDeleteAlert],
  );

  const handleClearAll = useCallback(async () => {
    if (clearingAll || activityItems.length === 0) return;
    setClearingAll(true);

    const snapshot = activityItems;
    setRemoved((prev) => {
      const next = new Set(prev);
      snapshot.forEach((row, i) => next.add(rowKey(row, i)));
      return next;
    });
    setLiveItems(EMPTY);
    setHistory(EMPTY);
    cacheWrite(historyKey, []);
    clearAlertLog();
    setLogTick((t) => t + 1);
    try {
      dispatch({ type: 'events/clearEvents' });
    } catch (_) {}
    try {
      dispatch({ type: 'events/setEvents', payload: [] });
    } catch (_) {}

    try {
      if (typeof onClearAlerts === 'function') {
        await onClearAlerts(snapshot);
      }
    } finally {
      setClearingAll(false);
    }
  }, [clearingAll, activityItems, dispatch, onClearAlerts, historyKey]);

  const handleSaveRule = useCallback(
    async (payload) => {
      let saved;
      try {
        saved = await saveAlert(payload, editingRule || undefined);
      } catch (err) {
        console.error('[alerts] save failed', err);
        notify(err?.message || 'Could not save the alert.', 'error');
        throw err;
      }
      try { await onSaveAlert?.(saved); } catch (_) {}
      refreshAlertCache();
      await reloadRules();
      setEditingRule(null);
      notify(editingRule ? 'Alert updated' : 'Alert saved');

      if (saved.emails?.length) {
        try {
          const missing = await checkEmailRecipients(saved.emails);
          if (missing.length) {
            notify(`Saved, but no user account has: ${missing.join(', ')}. Email can only go to user accounts.`, 'warning');
          }
        } catch (_) {}
      }
    },
    [editingRule, onSaveAlert, reloadRules, notify],
  );

  const handleDeleteRule = useCallback(
    async (rule) => {
      if (!rule) return;
      const ok = await confirm({
        title: 'Delete alert?',
        message: `"${rule.name || rule.type || 'Alert'}" will be removed.`,
        danger: true,
        confirmLabel: 'Delete',
      });
      if (!ok) return;
      try {
        await deleteAlert(rule);
        refreshAlertCache();
        setRulesList((prev) => prev.filter((r) => String(r?.id) !== String(rule.id)));
        notify('Alert deleted');
      } catch (err) {
        notify(err?.message || 'Could not delete the alert.', 'error');
        reloadRules();
      }
    },
    [confirm, notify, reloadRules],
  );

  const toggleSelectRule = (id) => {
    setSelectedRuleIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllRules = (checked) => {
    if (!checked) {
      setSelectedRuleIds(new Set());
      return;
    }
    setSelectedRuleIds(new Set(pagedRules.map((r, i) => r?.id ?? i)));
  };

  const listReady = historyReady || sourceActivity.length > 0 || sessionUserId == null;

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
          title="Alerts"
          icon={<NotificationsIcon sx={{ fontSize: 19 }} />}
          onBack={onBack || collapse}
          backLabel="Collapse panel"
          search={search}
          onSearchChange={setSearch}
          onMenu={() => setListView(true)}
          onAdd={openAddRuleForm}
          addLabel="Add alert"
        />
      </Box>

      {activityItems.length > 0 && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: '12px',
            py: '5px',
            borderBottom: '1px solid #E2E8F0',
            bgcolor: '#FFFFFF',
            flexShrink: 0,
          }}
        >
          <Typography sx={{ fontSize: 12, fontWeight: 600, color: MUTED }}>
            {normalizedActivity.length} {normalizedActivity.length === 1 ? 'alert' : 'alerts'}
          </Typography>

          <Button
            type="button"
            size="small"
            disabled={clearingAll}
            onClick={handleClearAll}
            startIcon={
              clearingAll ? (
                <CircularProgress size={12} color="inherit" />
              ) : (
                <ClearAllRoundedIcon sx={{ fontSize: 15 }} />
              )
            }
            sx={{
              textTransform: 'none',
              fontSize: 12,
              fontWeight: 600,
              color: ACCENT,
              px: '6px',
              py: '2px',
              minWidth: 0,
              lineHeight: 1.2,
              borderRadius: '6px',
              '&:hover': { bgcolor: ACCENT_SOFT },
            }}
          >
            {clearingAll ? 'Clearing...' : 'Clear all'}
          </Button>
        </Box>
      )}

      <Box
        onScroll={onListScroll}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          px: '10px',
          py: '6px',
          bgcolor: '#FFFFFF',
          overscrollBehavior: 'contain',
          WebkitOverflowScrolling: 'touch',
          ...scrollSx,
        }}
      >
        {normalizedActivity.length > 0 ? (
          normalizedActivity.slice(0, visibleCount).map((item) => (
            <EventRow
              key={item.id}
              item={item}
              selected={
                selectedId != null &&
                item.deviceId != null &&
                String(selectedId) === String(item.deviceId)
              }
              deleting={String(deletingId) === String(item.id)}
              onOpen={openEventOnMap}
              onDelete={handleDeleteOne}
            />
          ))
        ) : !listReady ? null : (
          <Box sx={{ py: 5, px: 2, textAlign: 'center', color: MUTED }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600, color: INK, mb: 0.5 }}>
              No alerts yet
            </Typography>
            <Typography sx={{ fontSize: 12, color: MUTED }}>
              Live alerts and toast notifications will appear here automatically.
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );

  const flatAlertsList = (
    <Box
      sx={{
        width: '100%',
        height: '100%',
        minHeight: 0,
        bgcolor: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: '20px',
          py: '14px',
          borderBottom: `1px solid ${BORDER}`,
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <NotificationsIcon sx={{ color: ACCENT, fontSize: 20 }} />
          <Typography
            onClick={() => setListView(false)}
            sx={{ fontSize: 16, fontWeight: 600, color: ACCENT, cursor: 'pointer' }}
          >
            Alerts
          </Typography>
          <Typography sx={{ fontSize: 15, color: '#94A3B8' }}>/</Typography>
          <Typography sx={{ fontSize: 16, fontWeight: 600, color: INK }}>
            List
          </Typography>
        </Box>

        <Button
          type="button"
          size="small"
          onClick={() => setListView(false)}
          sx={{
            textTransform: 'none',
            fontSize: 12.5,
            fontWeight: 600,
            color: ACCENT,
            borderRadius: '8px',
            '&:hover': { bgcolor: ACCENT_SOFT },
          }}
        >
          Back to alerts
        </Button>
      </Box>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
          px: '20px',
          py: '14px',
          flexShrink: 0,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            px: '14px',
            height: 38,
            width: 240,
            maxWidth: '100%',
            bgcolor: '#FFFFFF',
            border: `1px solid ${BORDER}`,
            borderRadius: '20px',
            '&:focus-within': { borderColor: ACCENT },
          }}
        >
          <SearchIcon sx={{ fontSize: 18, color: '#94A3B8' }} />
          <InputBase
            value={listSearch}
            onChange={(e) => {
              setListSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search"
            sx={{ flex: 1, fontSize: 13.5, color: INK }}
          />
        </Box>

        <Select
          size="small"
          displayEmpty
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          sx={{
            height: 38,
            minWidth: 150,
            borderRadius: '20px',
            bgcolor: '#FFFFFF',
            fontSize: 13,
            color: typeFilter ? INK : '#94A3B8',
            '& .MuiOutlinedInput-notchedOutline': { borderColor: BORDER },
          }}
        >
          <MenuItem value="">Select type...</MenuItem>
          {ruleTypes.map((t) => (
            <MenuItem key={t} value={t} sx={{ fontSize: 13 }}>
              {t}
            </MenuItem>
          ))}
        </Select>

        <Select
          size="small"
          displayEmpty
          value={deviceFilter}
          onChange={(e) => {
            setDeviceFilter(e.target.value);
            setPage(1);
          }}
          sx={{
            height: 38,
            minWidth: 145,
            borderRadius: '20px',
            bgcolor: '#FFFFFF',
            fontSize: 13,
            color: deviceFilter ? INK : '#94A3B8',
            '& .MuiOutlinedInput-notchedOutline': { borderColor: BORDER },
          }}
        >
          <MenuItem value="">With devices</MenuItem>
          <MenuItem value="with" sx={{ fontSize: 13 }}>Has devices</MenuItem>
          <MenuItem value="without" sx={{ fontSize: 13 }}>No devices</MenuItem>
        </Select>

        <IconButton
          type="button"
          onClick={openAddRuleForm}
          aria-label="Add alert"
          sx={{
            ml: 'auto',
            width: 44,
            height: 36,
            borderRadius: '10px',
            bgcolor: ACCENT,
            color: '#FFFFFF',
            '&:hover': { bgcolor: ACCENT_DARK, filter: 'brightness(0.94)' },
          }}
        >
          <AddRoundedIcon sx={{ fontSize: 20 }} />
        </IconButton>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '48px 130px minmax(180px, 1.4fr) minmax(150px, 1fr) 110px 44px',
          alignItems: 'center',
          px: '20px',
          py: '10px',
          borderTop: `1px solid ${BORDER}`,
          borderBottom: `1px solid ${BORDER}`,
          bgcolor: '#FFFFFF',
          flexShrink: 0,
        }}
      >
        <Checkbox
          size="small"
          checked={pagedRules.length > 0 && pagedRules.every((r, i) => selectedRuleIds.has(r?.id ?? i))}
          indeterminate={
            pagedRules.some((r, i) => selectedRuleIds.has(r?.id ?? i)) &&
            !pagedRules.every((r, i) => selectedRuleIds.has(r?.id ?? i))
          }
          onChange={(e) => toggleSelectAllRules(e.target.checked)}
          sx={{ p: '4px', color: '#CBD5E1', '&.Mui-checked': { color: ACCENT } }}
        />
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>Active</Typography>
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>Name</Typography>
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>Type</Typography>
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>Devices</Typography>
        <Box sx={{ display: 'flex', justifyContent: 'center', color: MUTED }}>
          <FormatListBulletedRoundedIcon sx={{ fontSize: 16 }} />
        </Box>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', ...scrollSx }}>
        {pagedRules.length > 0 ? (
          pagedRules.map((rule, idx) => {
            const id = rule?.id ?? idx;
            const isActive = rule?.active !== false;
            const name = rule?.name || rule?.title || rule?.type || `Alert ${idx + 1}`;
            const type = rule?.type || 'Custom alert';
            const devCount = getRuleDeviceCount(rule, allDevices.length);

            return (
              <Box
                key={id}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '48px 130px minmax(180px, 1.4fr) minmax(150px, 1fr) 110px 44px',
                  alignItems: 'center',
                  px: '20px',
                  py: '11px',
                  borderBottom: '1px solid #F1F5F9',
                  '&:hover': { bgcolor: SOFT },
                }}
              >
                <Checkbox
                  size="small"
                  checked={selectedRuleIds.has(id)}
                  onChange={() => toggleSelectRule(id)}
                  sx={{ p: '4px', color: '#CBD5E1', '&.Mui-checked': { color: ACCENT } }}
                />

                <Box>
                  <Box
                    component="span"
                    sx={{
                      display: 'inline-block',
                      px: '10px',
                      py: '3px',
                      borderRadius: '6px',
                      fontSize: 12,
                      fontWeight: 600,
                      bgcolor: isActive ? '#16A34A' : '#E2E8F0',
                      color: isActive ? '#FFFFFF' : '#475569',
                    }}
                  >
                    {isActive ? 'Active' : 'Inactive'}
                  </Box>
                </Box>

                <Typography
                  noWrap
                  onClick={() => openDialog(rule)}
                  sx={{ fontSize: 13.5, color: INK, cursor: 'pointer', '&:hover': { color: ACCENT } }}
                >
                  {name}
                </Typography>

                <Typography noWrap sx={{ fontSize: 13.5, color: '#334155' }}>
                  {type}
                </Typography>

                <Typography sx={{ fontSize: 13.5, color: '#334155' }}>
                  {devCount > 0 ? devCount : 'All'}
                </Typography>

                <IconButton
                  size="small"
                  onClick={(e) => setRowMenu({ anchor: e.currentTarget, rule })}
                  sx={{ color: MUTED }}
                >
                  <MoreVertRoundedIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Box>
            );
          })
        ) : (
          <Box sx={{ py: 8, textAlign: 'center', color: MUTED }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: INK, mb: 0.5 }}>
              {rulesLoading ? 'Loading alerts...' : 'No alerts configured'}
            </Typography>
            <Typography sx={{ fontSize: 13 }}>
              Click + to set up an alert rule.
            </Typography>
          </Box>
        )}
      </Box>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '14px',
          px: '20px',
          py: '12px',
          borderTop: `1px solid ${BORDER}`,
          bgcolor: '#FFFFFF',
          flexShrink: 0,
        }}
      >
        <Typography sx={{ fontSize: 13, color: '#475569' }}>Rows per page</Typography>
        <Select
          size="small"
          value={rowsPerPage}
          onChange={(e) => {
            setRowsPerPage(Number(e.target.value));
            setPage(1);
          }}
          sx={{
            height: 32,
            borderRadius: '8px',
            fontSize: 13,
            '& .MuiOutlinedInput-notchedOutline': { borderColor: BORDER },
          }}
        >
          {[10, 20, 50, 100].map((n) => (
            <MenuItem key={n} value={n} sx={{ fontSize: 13 }}>
              {n}
            </MenuItem>
          ))}
        </Select>

        <Typography sx={{ fontSize: 13, color: '#475569' }}>
          of {filteredListRules.length}
        </Typography>

        <IconButton
          size="small"
          disabled={currentPage <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          <ChevronLeftIcon sx={{ fontSize: 18 }} />
        </IconButton>

        <Box
          sx={{
            minWidth: 28,
            height: 28,
            px: '6px',
            borderRadius: '8px',
            border: `1px solid ${BORDER}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 13,
            fontWeight: 700,
            color: INK,
          }}
        >
          {currentPage}
        </Box>

        <IconButton
          size="small"
          disabled={currentPage >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        >
          <ChevronRightIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Box>
    </Box>
  );

  return (
    <Box ref={rootRef} sx={{ width: '100%', height: '100%', minHeight: 0 }}>
      <WorkspaceSplitLayout
        collapsed={collapsed}
        onToggleCollapse={onToggleCollapse}
        panel={renderPanel}
        mapPane={map || null}
        expandLabel="Open alerts"
        expandIcon={<NotificationsIcon sx={{ fontSize: 18 }} />}
      />

      {listView &&
        overlayRect &&
        createPortal(
          <Box
            sx={{
              position: 'fixed',
              top: overlayRect.top,
              left: overlayRect.left,
              width: overlayRect.width,
              height: overlayRect.height,
              zIndex: LIST_OVERLAY_Z,
              bgcolor: '#FFFFFF',
              isolation: 'isolate',
            }}
          >
            {flatAlertsList}
          </Box>,
          document.body,
        )}

      <Menu
        anchorEl={rowMenu?.anchor}
        open={Boolean(rowMenu)}
        onClose={() => setRowMenu(null)}
        transitionDuration={0}
      >
        <MenuItem
          onClick={() => {
            const target = rowMenu?.rule;
            setRowMenu(null);
            openDialog(target);
          }}
          sx={{ fontSize: 13 }}
        >
          <ListItemIcon sx={{ minWidth: 28 }}>
            <EditOutlinedIcon sx={{ fontSize: 16 }} />
          </ListItemIcon>
          Edit
        </MenuItem>
        <MenuItem
          onClick={() => {
            const target = rowMenu?.rule;
            setRowMenu(null);
            if (target) handleDeleteRule(target);
          }}
          sx={{ fontSize: 13, color: '#DC2626' }}
        >
          <ListItemIcon sx={{ minWidth: 28, color: '#DC2626' }}>
            <DeleteIcon sx={{ fontSize: 16 }} />
          </ListItemIcon>
          Delete
        </MenuItem>
      </Menu>

      {dialogOpen && (
        <AlertFormDialog
          key={dialogKey}
          open
          onClose={() => {
            setDialogOpen(false);
            setEditingRule(null);
          }}
          onSave={handleSaveRule}
          devices={allDevices}
          geofences={allGeofences}
          initial={editingRule}
        />
      )}

      {confirmDialog}
      <Toast toast={toast} onClose={closeToast} />
    </Box>
  );
};

export default memo(AlertsPage);
export { AlertsPage };
