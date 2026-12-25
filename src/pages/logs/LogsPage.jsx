import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector, shallowEqual } from 'react-redux';
import {
  Box, Checkbox, Chip, CircularProgress, IconButton, InputBase, Menu, MenuItem,
  Paper, Select, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, Typography,
} from '@mui/material';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import { BRAND } from '../../brand/brand';
const PRIMARY = BRAND.primary || '#20AAB2';
const TEXT = 'var(--theme-text, var(--tl-text-primary, #30313D))';
const SECONDARY = 'var(--theme-neutral-700, var(--tl-text-secondary, #6B7485))';
const MUTED = 'var(--theme-neutral-500, var(--tl-text-muted, #AAB3C0))';
const BORDER = 'var(--theme-border, var(--tl-border, #DDE3E8))';
const SURFACE = 'var(--theme-base, var(--tl-surface, #ffffff))';
const SOFT = 'var(--theme-neutral-50, var(--tl-surface-soft, #F8FAFD))';
const PAGE_BG = 'var(--theme-neutral-100, var(--tl-page-bg, #F6F7F9))';
const FONT = 'var(--tl-font-sans, Inter, system-ui, -apple-system, "Segoe UI", sans-serif)';
const font = { fontFamily: `${FONT} !important` };
const LOG_TABS = [
  { key: 'scheduled', label: 'Scheduled report log' },
  { key: 'tracker', label: 'Tracker server logs' },
  { key: 'unregistered', label: 'Unregistered devices' },
];
const formatDateTime = (value) => { if (!value) return '—'; const d = new Date(value); if (Number.isNaN(d.getTime())) return String(value); const pad = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const formatBytes = (bytes) => { const num = Number(bytes); if (!num || Number.isNaN(num) || num <= 0) return '—'; if (num < 1024) return `${num} B`; if (num < 1024 * 1024) return `${(num / 1024).toFixed(2)} KB`; return `${(num / (1024 * 1024)).toFixed(2)} MB`; };
const selectFilterSx = { height: 36, borderRadius: '8px', backgroundColor: SOFT, fontSize: 12, ...font, '& fieldset': { borderColor: BORDER }, '&:hover fieldset': { borderColor: PRIMARY } };
const thSx = { backgroundColor: SURFACE, fontWeight: '600 !important', color: TEXT, borderBottom: `1px solid ${BORDER}`, whiteSpace: 'nowrap', ...font };
const searchBoxSx = { display: 'flex', alignItems: 'center', flex: 1, minWidth: 0, maxWidth: 320, height: 34, px: '12px', boxSizing: 'border-box', border: `1px solid ${BORDER}`, borderRadius: '999px', '&:focus-within': { borderColor: PRIMARY } };
export default function LogsPage() {
  const usersMap = useSelector((state) => state.users?.items || {}, shallowEqual);
  const devicesMap = useSelector((state) => state.devices?.items || {}, shallowEqual);
  const [activeTab, setActiveTab] = useState('scheduled');
  const [search, setSearch] = useState('');
  const [reportType, setReportType] = useState('');
  const [connectionFilter, setConnectionFilter] = useState('');
  const [scheduledRows, setScheduledRows] = useState([]);
  const [trackerLogs, setTrackerLogs] = useState([]);
  const [unregisteredRows, setUnregisteredRows] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [rowMenu, setRowMenu] = useState(null);
  const usersMapRef = useRef(usersMap);
  usersMapRef.current = usersMap;
  const devicesMapRef = useRef(devicesMap);
  devicesMapRef.current = devicesMap;
  const hasLoadedRef = useRef(false);
  const inFlightRef = useRef(false);
  const loadData = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (!hasLoadedRef.current) setLoading(true);
    try {
      const [reportsRes, devicesRes] = await Promise.allSettled([
        fetch('/api/reports/scheduled', { credentials: 'include', headers: { Accept: 'application/json' } }),
        fetch('/api/devices', { credentials: 'include', headers: { Accept: 'application/json' } }),
      ]);
      if (reportsRes.status === 'fulfilled' && reportsRes.value.ok) { try { const r = await reportsRes.value.json(); setScheduledRows(Array.isArray(r) ? r : []); } catch { setScheduledRows([]); } } else { setScheduledRows([]); }
      let apiDevices = [];
      if (devicesRes.status === 'fulfilled' && devicesRes.value.ok) { try { const d = await devicesRes.value.json(); if (Array.isArray(d)) apiDevices = d; } catch {} }
      const byId = new Map();
      [...Object.values(devicesMapRef.current || {}), ...apiDevices].forEach((dev) => { const key = String(dev.id ?? dev.uniqueId ?? dev.name); if (!key) return; byId.set(key, { id: dev.id ?? key, name: dev.name || `Device #${key}`, uniqueId: dev.uniqueId || '—', status: dev.status || 'offline', lastUpdate: dev.lastUpdate || null }); });
      setTrackerLogs(Array.from(byId.values()));
      setUnregisteredRows([]);
      hasLoadedRef.current = true;
    } finally { setLoading(false); inFlightRef.current = false; }
  }, []);
  useEffect(() => {
    loadData();
    const timer = setInterval(() => { loadData(); }, 60000);
    return () => clearInterval(timer);
  }, [loadData]);
  const filteredScheduled = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scheduledRows.filter((row, idx) => {
      const title = row.title || row.name || `Scheduled Report #${idx + 1}`;
      const type = row.type || 'Travel sheet';
      const scheduleLabel = row.schedule || row.frequency || row.cron || row.period || 'Daily';
      const nextRun = row.nextRun || row.nextScheduledRun || row.rescheduledAt || row.nextExecution || row.lastRun || '—';
      const format = String(row.format || 'PDF').toUpperCase();
      const userEmail = row.userEmail || usersMapRef.current[row.userId]?.email || '—';
      const emailTo = row.email || row.sendToEmail || '';
      if (reportType && type.toLowerCase() !== reportType.toLowerCase()) return false;
      if (!q) return true;
      return [title, type, scheduleLabel, nextRun, format, userEmail, emailTo].some((v) => String(v).toLowerCase().includes(q));
    });
  }, [scheduledRows, search, reportType]);
  const filteredTrackerLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trackerLogs.filter((item) => {
      const isConnected = String(item.status).toLowerCase() === 'online';
      if (connectionFilter === 'online' && !isConnected) return false;
      if (connectionFilter === 'offline' && isConnected) return false;
      if (!q) return true;
      return [item.name, item.uniqueId, item.status, formatDateTime(item.lastUpdate)].some((v) => String(v).toLowerCase().includes(q));
    });
  }, [trackerLogs, search, connectionFilter]);
  const trackerStats = useMemo(() => ({ totalDevices: trackerLogs.length, connectedCount: trackerLogs.filter((d) => String(d.status).toLowerCase() === 'online').length }), [trackerLogs]);
  const toggleSelectRow = (id) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  return (
    <Box sx={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', backgroundColor: PAGE_BG, ...font, overflow: 'hidden' }}>
      <Box sx={{ px: 2, pt: 1.5, backgroundColor: SURFACE, borderBottom: `1px solid ${BORDER}`, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionOutlinedIcon sx={{ color: PRIMARY, fontSize: 18 }} />
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: TEXT, ...font }}>Logs / {LOG_TABS.find((t) => t.key === activeTab)?.label}</Typography>
          </Box>
          <IconButton size="small" onClick={loadData} sx={{ color: PRIMARY }}>
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Box>
        <Tabs value={activeTab} onChange={(_, v) => { setActiveTab(v); setSelectedIds([]); setSearch(''); }} sx={{ minHeight: 38, '& .MuiTab-root': { minHeight: 38, py: 0.5, px: 1.5, textTransform: 'none', fontSize: 12, fontWeight: 500, ...font }, '& .Mui-selected': { color: PRIMARY, fontWeight: 600 }, '& .MuiTabs-indicator': { backgroundColor: PRIMARY } }}>
          {LOG_TABS.map((tab) => (<Tab key={tab.key} value={tab.key} label={tab.label} />))}
        </Tabs>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        <Paper elevation={0} sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', borderRadius: '10px', border: `1px solid ${BORDER}`, backgroundColor: SURFACE, overflow: 'hidden' }}>
          {activeTab === 'scheduled' && (
            <>
              <Box sx={{ p: 1.5, display: 'flex', gap: 1.25, flexWrap: 'wrap', borderBottom: `1px solid ${BORDER}` }}>
                <Box sx={searchBoxSx}>
                  <SearchIcon sx={{ color: MUTED, fontSize: 17, mr: 0.75 }} />
                  <InputBase placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} inputProps={{ 'aria-label': 'Search logs' }} sx={{ flex: 1, minWidth: 0, fontSize: 13, color: TEXT, ...font }} />
                </Box>
                <Select displayEmpty value={reportType} onChange={(e) => setReportType(e.target.value)} renderValue={(v) => v || <span style={{ color: MUTED }}>Select type...</span>} sx={{ ...selectFilterSx, minWidth: 165 }}>
                  <MenuItem value="">All types</MenuItem><MenuItem value="Travel sheet">Travel sheet</MenuItem><MenuItem value="General information">General information</MenuItem>
                </Select>
              </Box>
              <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                <Table size="small" stickyHeader sx={{ minWidth: 980 }}>
                  <TableHead><TableRow>
                    <TableCell padding="checkbox" sx={thSx}><Checkbox size="small" checked={filteredScheduled.length > 0 && selectedIds.length === filteredScheduled.length} onChange={() => setSelectedIds(selectedIds.length === filteredScheduled.length ? [] : filteredScheduled.map((r, i) => r.id ?? i))} /></TableCell>
                    {['Title', 'Type', 'Schedule', 'Rescheduled / Next run', 'Format', 'Size', 'User', 'Send to email', 'Is send'].map((col) => (<TableCell key={col} align={col === 'Is send' ? 'center' : 'left'} sx={thSx}>{col}</TableCell>))}
                    <TableCell align="right" sx={thSx} />
                  </TableRow></TableHead>
                  <TableBody>
                    {loading ? (<TableRow><TableCell colSpan={11} align="center" sx={{ py: 4 }}><CircularProgress size={22} sx={{ color: PRIMARY }} /></TableCell></TableRow>)
                    : filteredScheduled.length === 0 ? (<TableRow><TableCell colSpan={11} align="center" sx={{ py: 4, color: SECONDARY }}>No configured scheduled reports found.</TableCell></TableRow>)
                    : filteredScheduled.map((row, idx) => {
                      const rowId = row.id ?? idx;
                      const sent = row.sent ?? row.isSent ?? row.delivered ?? null;
                      const scheduleLabel = row.schedule || row.frequency || row.cron || row.period || 'Daily';
                      const nextRun = row.nextRun || row.nextScheduledRun || row.rescheduledAt || row.nextExecution || row.lastRun || '—';
                      return (<TableRow key={rowId} hover>
                        <TableCell padding="checkbox"><Checkbox size="small" checked={selectedIds.includes(rowId)} onChange={() => toggleSelectRow(rowId)} /></TableCell>
                        <TableCell>{row.title || row.name || `Scheduled Report #${idx + 1}`}</TableCell>
                        <TableCell>{row.type || 'Travel sheet'}</TableCell>
                        <TableCell>{scheduleLabel}</TableCell>
                        <TableCell sx={{ color: PRIMARY, fontWeight: 500 }}>{nextRun === '—' ? '—' : formatDateTime(nextRun)}</TableCell>
                        <TableCell>{String(row.format || 'PDF').toUpperCase()}</TableCell>
                        <TableCell>{row.size ? formatBytes(row.size) : '—'}</TableCell>
                        <TableCell>{row.userEmail || usersMapRef.current[row.userId]?.email || '—'}</TableCell>
                        <TableCell>{row.email || row.sendToEmail || ''}</TableCell>
                        <TableCell align="center">{sent === null ? '—' : (<Chip size="small" label={sent ? 'Yes' : 'No'} sx={{ height: 20, borderRadius: '4px', fontWeight: 600, backgroundColor: sent ? '#16A34A' : '#DC2626', color: '#fff' }} />)}</TableCell>
                        <TableCell align="right"><IconButton size="small" onClick={(e) => setRowMenu({ anchor: e.currentTarget, row })}><MoreVertIcon fontSize="small" /></IconButton></TableCell>
                      </TableRow>);
                    })}
                  </TableBody>
                </Table>
              </Box>
            </>
          )}
          {activeTab === 'tracker' && (
            <>
              <Box sx={{ p: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.25, flexWrap: 'wrap', borderBottom: `1px solid ${BORDER}` }}>
                <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', alignItems: 'center' }}>
                  <Box sx={searchBoxSx}>
                    <SearchIcon sx={{ color: MUTED, fontSize: 17, mr: 0.75 }} />
                    <InputBase placeholder="Search device or IMEI..." value={search} onChange={(e) => setSearch(e.target.value)} inputProps={{ 'aria-label': 'Search logs' }} sx={{ flex: 1, minWidth: 0, fontSize: 13, color: TEXT, ...font }} />
                  </Box>
                  <Select displayEmpty value={connectionFilter} onChange={(e) => setConnectionFilter(e.target.value)} renderValue={(v) => v ? (v === 'online' ? 'Connected' : 'Offline') : <span style={{ color: MUTED }}>Connection status...</span>} sx={{ ...selectFilterSx, minWidth: 165 }}>
                    <MenuItem value="">All devices</MenuItem><MenuItem value="online">Connected</MenuItem><MenuItem value="offline">Offline</MenuItem>
                  </Select>
                </Box>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography sx={{ fontSize: 12, color: SECONDARY }}>Connected: <Box component="span" sx={{ color: TEXT, fontWeight: 600 }}>{trackerStats.connectedCount} / {trackerStats.totalDevices}</Box></Typography>
                </Box>
              </Box>
              <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                <Table size="small" stickyHeader sx={{ minWidth: 820 }}>
                  <TableHead><TableRow>{['Device', 'IMEI / ID', 'Server connection', 'Last update sent to server'].map((col) => (<TableCell key={col} sx={thSx}>{col}</TableCell>))}</TableRow></TableHead>
                  <TableBody>
                    {loading && trackerLogs.length === 0 ? (<TableRow><TableCell colSpan={4} align="center" sx={{ py: 4 }}><CircularProgress size={22} sx={{ color: PRIMARY }} /></TableCell></TableRow>)
                    : filteredTrackerLogs.length === 0 ? (<TableRow><TableCell colSpan={4} align="center" sx={{ py: 4, color: SECONDARY }}>No connected devices or server logs found.</TableCell></TableRow>)
                    : filteredTrackerLogs.map((item) => { const isConnected = String(item.status).toLowerCase() === 'online'; return (<TableRow key={item.id} hover><TableCell sx={{ fontWeight: 500, color: TEXT }}>{item.name}</TableCell><TableCell sx={{ fontFamily: 'monospace', color: SECONDARY }}>{item.uniqueId}</TableCell><TableCell><Chip size="small" label={isConnected ? 'Connected' : 'Offline'} sx={{ height: 20, borderRadius: '4px', fontWeight: 600, backgroundColor: isConnected ? '#16A34A' : '#64748B', color: '#fff' }} /></TableCell><TableCell>{formatDateTime(item.lastUpdate)}</TableCell></TableRow>); })}
                  </TableBody>
                </Table>
              </Box>
            </>
          )}
          {activeTab === 'unregistered' && (
            <Box sx={{ p: 2, overflow: 'auto', flex: 1 }}>
              {unregisteredRows.length === 0 ? (<Typography sx={{ fontSize: 12, color: SECONDARY }}>No unregistered devices detected.</Typography>)
              : unregisteredRows.map((dev, i) => (<Typography key={i} sx={{ fontSize: 12, color: TEXT, py: 0.5, borderBottom: `1px solid ${BORDER}` }}>{dev.uniqueId || dev.imei || JSON.stringify(dev)}</Typography>))}
            </Box>
          )}
        </Paper>
      </Box>
      <Menu anchorEl={rowMenu?.anchor} open={Boolean(rowMenu)} onClose={() => setRowMenu(null)}><MenuItem onClick={() => setRowMenu(null)}>View details</MenuItem></Menu>
    </Box>
  );
}
