import React, { memo, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Box, Paper, Typography } from '@mui/material';
import { CardArrowButton } from './HomePanels';
import { fetchRecentEvents, getHomeCache, whenHomeExtras } from './useHomeDevices';
import { BORDER, CARD_RADIUS, FLOAT_SHADOW, scrollableSx } from './homeStyles';

const DAY = 86400000;
const WARN_DAYS = 30; // show units this close to expiry
const RED = '#DC2626';
const AMBER = '#CA8A04';
const GREEN = '#16A34A';
const BLUE = '#2563EB';

const TYPES = {
  deviceOnline: ['Came online', GREEN],
  deviceOffline: ['Went offline', RED],
  deviceMoving: ['Started moving', GREEN],
  deviceStopped: ['Stopped', BLUE],
  deviceOverspeed: ['Overspeed', RED],
  ignitionOn: ['Ignition on', GREEN],
  ignitionOff: ['Ignition off', BLUE],
  geofenceEnter: ['Entered geofence', BLUE],
  geofenceExit: ['Left geofence', AMBER],
  alarm: ['Alarm', RED],
  maintenance: ['Maintenance due', AMBER],
};

const getJson = async (url, signal) => {
  const res = await fetch(url, { credentials: 'include', headers: { Accept: 'application/json' }, signal });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
};

const ago = (time) => {
  const m = Math.floor((Date.now() - time) / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  return `${Math.floor(m / 60)} hr ago`;
};

const expiryItem = (key, name, expirationTime, deviceId) => {
  const exp = new Date(expirationTime || '').getTime();
  if (!Number.isFinite(exp)) return null;
  const left = exp - Date.now();
  const days = Math.ceil(left / DAY);
  return {
    key,
    deviceId,
    name,
    days,
    text: left <= 0 ? 'Subscription expired' : `Expires ${new Date(exp).toLocaleDateString()}`,
    right: left <= 0 ? 'Expired' : `${days} ${days === 1 ? 'day' : 'days'} left`,
    color: left <= 0 || days <= 7 ? RED : days <= WARN_DAYS ? AMBER : GREEN,
  };
};

const TABS = [['all', 'All'], ['expiry', 'Expiry'], ['activity', 'Activity']];

const RecentEvents = ({ devices, onLocate }) => {
  const storeUser = useSelector((s) => s.session?.user);
  const [sessionUser, setSessionUser] = useState(null);
  const userId = storeUser?.id;
  const [events, setEvents] = useState(() => getHomeCache(userId)?.events || []);
  const [state, setState] = useState(() => (getHomeCache(userId)?.events ? 'ready' : 'loading'));
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState('all');
  const user = storeUser || sessionUser;
  const idsKey = devices.map((d) => d.id).join(',');

  useEffect(() => {
    if (storeUser) return undefined;
    const c = new AbortController();
    getJson('/api/session', c.signal).then(setSessionUser).catch(() => {});
    return () => c.abort();
  }, [storeUser]);

  useEffect(() => {
    if (!idsKey) return undefined;
    const c = new AbortController();
    const load = async () => {
      try {
        const rows = await fetchRecentEvents(idsKey.split(','), c.signal);
        const saved = getHomeCache(userId);
        if (saved) saved.events = rows;
        setEvents(rows);
        setState('ready');
      } catch {
        if (!c.signal.aborted) setState('error');
      }
    };
    whenHomeExtras().then(() => {
      if (c.signal.aborted) return;
      const rows = getHomeCache(userId)?.events;
      if (!rows) {
        load();
        return;
      }
      setEvents(rows);
      setState('ready');
    });
    const timer = setInterval(load, 60000);
    return () => {
      c.abort();
      clearInterval(timer);
    };
  }, [idsKey, userId]);

  const items = useMemo(() => {
    const names = new Map(devices.map((d) => [String(d.id), d.name || d.uniqueId]));
    const account = user && expiryItem('account', 'Your account', user.expirationTime);
    const expiring = devices
      .map((d) => expiryItem(`exp-${d.id}`, d.name || d.uniqueId, d.expirationTime, d.id))
      .filter((i) => i && i.days <= WARN_DAYS)
      .sort((a, b) => a.days - b.days);
    const activity = events
      .filter((e) => names.has(String(e.deviceId)) && e.type !== 'deviceUnknown')
      .map((e) => ({ ...e, time: new Date(e.eventTime || e.serverTime).getTime() }))
      .sort((a, b) => b.time - a.time)
      .slice(0, 50)
      .map((e) => {
        const [label, color] = TYPES[e.type] || [e.type, BLUE];
        const alarm = e.type === 'alarm' && e.attributes?.alarm;
        return {
          key: `ev-${e.id}`,
          deviceId: e.deviceId,
          name: names.get(String(e.deviceId)),
          text: alarm ? `Alarm: ${alarm}` : label,
          right: ago(e.time),
          color,
        };
      });
    return [account, ...expiring, ...activity].filter(Boolean);
  }, [devices, events, user]);

  const shown = items.filter((i) => tab === 'all' || (tab === 'activity') === i.key.startsWith('ev-'));
  const note =
    tab !== 'expiry' && state !== 'ready'
      ? state === 'error' ? 'Could not load events. Retrying every minute.' : 'Loading events…'
      : !shown.length
        ? tab === 'expiry' ? 'Nothing expires in the next 30 days.' : 'No events in the last 24 hours.'
        : '';

  return (
    <Paper elevation={0} sx={{ flexShrink: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', alignSelf: collapsed ? 'start' : 'stretch', pointerEvents: 'auto', p: '12px', border: `1px solid ${BORDER}`, borderRadius: CARD_RADIUS, boxShadow: FLOAT_SHADOW }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: '4px' }}>
        <Typography sx={{ fontSize: 15, fontWeight: 600, color: '#1E293B', letterSpacing: '-0.01em' }}>Recent events</Typography>
        <Box sx={{ px: 1, borderRadius: '6px', bgcolor: '#F1F5F9', color: '#334155', fontSize: 12, fontWeight: 600, lineHeight: '22px' }}>{items.length}</Box>
        <Box sx={{ ml: 'auto' }}>
          <CardArrowButton collapsed={collapsed} onClick={() => setCollapsed((c) => !c)} label="Toggle recent events" />
        </Box>
      </Box>

      {!collapsed && (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2px', p: '3px', my: 1, flexShrink: 0, borderRadius: '10px', bgcolor: '#F1F5F9' }}>
            {TABS.map(([key, label]) => (
              <Box
                key={key}
                component="button"
                type="button"
                aria-pressed={tab === key}
                onClick={() => setTab(key)}
                sx={{ height: 28, border: 0, borderRadius: '8px', font: 'inherit', fontSize: 12, fontWeight: 600, bgcolor: tab === key ? '#fff' : 'transparent', color: tab === key ? '#1E293B' : '#64748B', boxShadow: tab === key ? '0 1px 3px rgba(15,23,42,0.12)' : 'none' }}
              >
                {label}
              </Box>
            ))}
          </Box>
          <Box sx={{ flex: { xs: '0 0 auto', md: '1 1 0' }, minHeight: 0, maxHeight: { xs: 144, md: 'none' }, overflowY: 'auto', ...scrollableSx }}>
            {shown.map((i) => (
              <Box
                key={i.key}
                onClick={() => i.deviceId != null && onLocate(i.deviceId)}
                sx={{ display: 'flex', alignItems: 'center', gap: 1, p: '6px 8px', mb: '4px', borderRadius: '10px', bgcolor: '#F8FAFC' }}
              >
                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: i.color, flexShrink: 0 }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: 13, fontWeight: 600, color: '#1E293B', lineHeight: 1.35 }}>{i.name}</Typography>
                  <Typography noWrap sx={{ fontSize: 11.5, color: '#64748B', lineHeight: 1.35 }}>{i.text}</Typography>
                </Box>
                <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: '#475569', flexShrink: 0 }}>{i.right}</Typography>
              </Box>
            ))}
            {note && <Typography sx={{ py: 1.5, textAlign: 'center', fontSize: 12, color: '#64748B' }}>{note}</Typography>}
          </Box>
        </>
      )}
    </Paper>
  );
};

export default memo(RecentEvents);