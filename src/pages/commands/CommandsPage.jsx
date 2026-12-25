import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Typography, InputBase, Chip, Box, Paper, TextField, Button, MenuItem, CircularProgress, IconButton } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import SendIcon from '@mui/icons-material/Send';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import RefreshIcon from '@mui/icons-material/Refresh';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { BRAND } from '../../brand/brand';
import { PageShell } from '../../layout/PageKit';
// No ../common, no ../util - fetch helper defined locally. Three-dot menus removed.
const fetchOrThrow = async (url, options = {}) => { const res = await fetch(url, { ...options, credentials: options.credentials || 'include' }); if (!res.ok) throw new Error(`Request failed (${res.status})`); return res; };
const getJson = async (url) => { try { const r = await fetchOrThrow(url, { cache: 'no-store' }); const j = await r.json(); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
const FONT = { fontFamily: 'var(--tl-font-sans, Inter, sans-serif) !important' };
const TEXT = 'var(--tl-text-primary, #30313D)';
const TEXT2 = 'var(--tl-text-secondary, #6B7485)';
const MUTED = 'var(--tl-text-muted, #AAB3C0)';
const BORDER = 'var(--tl-border, #DDE3E8)';
const SURFACE = 'var(--tl-surface, #ffffff)';
const SOFT = 'var(--tl-surface-soft, #F8FAFD)';
const DAY = 24 * 60 * 60 * 1000;
const convoKey = (deviceId) => `tracklink-commands-${deviceId}`;
const readSavedConvo = (deviceId) => { try { const j = JSON.parse(localStorage.getItem(convoKey(deviceId)) || '[]'); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
const writeSavedConvo = (deviceId, list) => { try { const fresh = (list || []).filter((m) => { const d = new Date(m.time); return m.time && (Date.now() - d.getTime()) <= DAY; }).slice(-200); localStorage.setItem(convoKey(deviceId), JSON.stringify(fresh)); } catch (e) {} };
const sameMessage = (a, b) => a.kind === b.kind && a.text === b.text && Math.abs(new Date(a.time || 0) - new Date(b.time || 0)) < 10000;
const mergeConvo = (a, b) => { const out = [...(a || [])]; (b || []).forEach((m) => { if (!out.some((x) => sameMessage(x, m) || (x.id && x.id === m.id))) out.push(m); }); return out.filter((m) => { const d = new Date(m.time); return m.time && (Date.now() - d.getTime()) <= DAY; }).sort((x, y) => new Date(x.time || 0) - new Date(y.time || 0)); };
const fieldSx = { '& .MuiOutlinedInput-root': { height: '38px', fontSize: '13px', borderRadius: '8px', backgroundColor: SURFACE, ...FONT, '& fieldset': { borderColor: BORDER } }, '& .MuiOutlinedInput-input': { fontSize: '13px', padding: '8px 12px', ...FONT }, '& .MuiInputLabel-root': { fontSize: '12px', ...FONT }, '& .MuiFormHelperText-root': { fontSize: '11px', ...FONT } };
const labelFor = (type) => ({ engineStop: 'Stop Engine', engineResume: 'Resume Engine', custom: 'Custom Command' }[type] || String(type || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()));
const sortTypes = (list) => [...list].sort((a, b) => { const ta = String(a?.type || a); const tb = String(b?.type || b); if (ta === 'custom' && tb !== 'custom') return 1; if (tb === 'custom' && ta !== 'custom') return -1; return ta.localeCompare(tb); });
const attrNamesFor = (t) => { const a = t?.attributes; if (!a) return []; if (Array.isArray(a)) return a.map((x) => String(typeof x === 'string' ? x : x?.name || x?.key || '')).filter(Boolean); if (typeof a === 'object') return Object.keys(a); return []; };
const fmtTime = (v) => { if (!v) return ''; const d = new Date(v); return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString([], { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
const sentTextFor = (cmd) => { if (cmd.type === 'custom') return String(cmd.attributes?.data || cmd.attributes?.message || 'Custom message'); if (cmd.type === 'engineStop') return 'Stop Engine'; if (cmd.type === 'engineResume') return 'Resume Engine'; return labelFor(cmd.type); };
const pickReplyText = (obj) => { const a = obj?.attributes || {}; const v = a.message ?? a.result ?? a.response ?? a.reply ?? a.data ?? a.text ?? a.commandResult ?? obj?.result ?? obj?.response ?? obj?.reply ?? obj?.message ?? ''; const s = String(v ?? '').trim(); return s && s !== 'null' && s !== 'undefined' ? s : ''; };
const isReplyEvent = (ev) => { const t = String(ev?.type || '').toLowerCase(); return t.includes('command') || t.includes('result') || !!pickReplyText(ev); };
// IDENTIFIER under the unit name: IMEI when the tracker sends it, otherwise the device uniqueId. No icon, no image, no time/date.
const identifierFor = (d) => String(d?.attributes?.imei || d?.attributes?.IMEI || d?.imei || d?.uniqueId || d?.phone || '').trim();
export default function CommandsPage() {
  const PRIMARY = BRAND.primary;
  const [search, setSearch] = useState('');
  const [devices, setDevices] = useState([]);
  const [groups, setGroups] = useState([]);
  const [positions, setPositions] = useState({});
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [spinningGroup, setSpinningGroup] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [types, setTypes] = useState([]);
  const [selectedType, setSelectedType] = useState('');
  const [attrs, setAttrs] = useState([{ key: '', value: '' }]);
  const [customMessage, setCustomMessage] = useState('');
  const [conversation, setConversation] = useState([]);
  const [sending, setSending] = useState(false);
  const [quickSending, setQuickSending] = useState('');
  const [loadingDevices, setLoadingDevices] = useState(true);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const scrollRef = useRef(null);
  const showToast = useCallback((title, text, kind = 'success') => { if (toastTimer.current) clearTimeout(toastTimer.current); setToast({ title, text, kind }); toastTimer.current = setTimeout(() => setToast(null), 3500); }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  const loadDevices = useCallback(async (first = false) => {
    if (first) setLoadingDevices(true);
    try {
      const [devRes, grpRes, posRes] = await Promise.all([ fetchOrThrow('/api/devices', { cache: 'no-store' }).catch(() => null), fetchOrThrow('/api/groups', { cache: 'no-store' }).catch(() => null), fetchOrThrow('/api/positions', { cache: 'no-store' }).catch(() => null) ]);
      if (devRes) { const list = await devRes.json(); if (Array.isArray(list)) setDevices(list); }
      if (grpRes) { const list = await grpRes.json(); if (Array.isArray(list)) setGroups(list); }
      if (posRes) { const list = await posRes.json(); const map = {}; (Array.isArray(list) ? list : []).forEach((p) => { map[p.deviceId] = p; }); setPositions(map); }
    } catch (e) {}
    setLoadingDevices(false);
  }, []);
  useEffect(() => { loadDevices(true); const t = setInterval(() => loadDevices(false), 30000); return () => clearInterval(t); }, [loadDevices]);
  const loadConversation = useCallback(async (deviceId) => {
    if (!deviceId) return;
    const since = new Date(Date.now() - DAY).toISOString(); const now = new Date().toISOString();
    const [commands, eventsByDevice, eventsAll, reportEvents, posList] = await Promise.all([ getJson(`/api/commands?deviceId=${deviceId}`), getJson(`/api/events?deviceId=${deviceId}&from=${encodeURIComponent(since)}&to=${encodeURIComponent(now)}`), getJson(`/api/events?from=${encodeURIComponent(since)}&to=${encodeURIComponent(now)}`), getJson(`/api/reports/events?deviceId=${deviceId}&from=${encodeURIComponent(since)}&to=${encodeURIComponent(now)}`), getJson(`/api/positions?deviceId=${deviceId}&from=${encodeURIComponent(since)}&to=${encodeURIComponent(now)}`) ]);
    const sent = []; const replies = []; const seenReply = new Set();
    const addReply = (id, text, time) => { const key = `${text}|${new Date(time || 0).getTime()}`; if (!text || seenReply.has(key)) return; seenReply.add(key); replies.push({ id, kind: 'reply', type: 'Device reply', text, time }); };
    commands.forEach((c) => { sent.push({ id: `sent-${c.id}`, kind: 'sent', type: c.type, text: sentTextFor(c), time: c.sendTime || c.fixTime || c.serverTime || c.deviceTime }); const rt = pickReplyText(c); if (rt && rt !== sentTextFor(c)) addReply(`cmdreply-${c.id}`, rt, c.sendTime || c.serverTime || c.deviceTime); });
    [...eventsByDevice, ...eventsAll.filter((e) => String(e.deviceId) === String(deviceId)), ...reportEvents].filter(isReplyEvent).forEach((e) => addReply(`reply-${e.id}`, pickReplyText(e) || labelFor(e.type), e.serverTime || e.eventTime || e.deviceTime));
    posList.forEach((p) => { const rt = pickReplyText(p); if (rt) addReply(`pos-${p.id}`, rt, p.serverTime || p.deviceTime || p.fixTime); });
    const backend = [...sent, ...replies].filter((m) => { const d = new Date(m.time); return m.time && (Date.now() - d.getTime()) <= DAY; }).sort((a, b) => new Date(a.time || 0) - new Date(b.time || 0));
    const merged = mergeConvo(readSavedConvo(deviceId), backend); setConversation(merged); writeSavedConvo(deviceId, merged);
  }, []);
  const loadTypes = useCallback(async (deviceId) => { if (!deviceId) return; setLoadingTypes(true); try { const res = await fetchOrThrow(`/api/commands/types?deviceId=${deviceId}`, { cache: 'no-store' }); const list = await res.json(); setTypes(Array.isArray(list) ? list : []); } catch (e) { setTypes([]); } setLoadingTypes(false); }, []);
  const selectDevice = (device) => { setSelectedId(device.id); setSelectedType(''); setAttrs([{ key: '', value: '' }]); setCustomMessage(''); setConversation(readSavedConvo(device.id)); loadTypes(device.id); loadConversation(device.id); };
  useEffect(() => { if (!selectedId) return; const t = setInterval(() => loadConversation(selectedId), 5000); return () => clearInterval(t); }, [selectedId, loadConversation]);
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [conversation.length]);
  const selectedDevice = devices.find((d) => String(d.id) === String(selectedId)) || null;
  const sortedTypes = useMemo(() => sortTypes(types), [types]);
  const selectedTypeObj = types.find((t) => String(t?.type || t) === String(selectedType)) || null;
  const knownAttrs = useMemo(() => attrNamesFor(selectedTypeObj), [selectedTypeObj]);
  useEffect(() => { if (selectedType && selectedType !== 'custom') setAttrs(knownAttrs.length ? knownAttrs.map((k) => ({ key: k, value: '' })) : [{ key: '', value: '' }]); }, [selectedType, knownAttrs.join('|')]);
  const filteredDevices = useMemo(() => { const q = search.trim().toLowerCase(); if (!q) return devices; return devices.filter((d) => String(d.name || '').toLowerCase().includes(q) || String(d.uniqueId || '').toLowerCase().includes(q) || String(d?.attributes?.imei || '').toLowerCase().includes(q)); }, [devices, search]);
  const grouped = useMemo(() => { const groupMap = new Map(); groups.forEach((g) => groupMap.set(String(g.id), g)); const byGroup = new Map(); filteredDevices.forEach((d) => { const key = d.groupId ? String(d.groupId) : 'ungrouped'; if (!byGroup.has(key)) byGroup.set(key, []); byGroup.get(key).push(d); }); const out = []; if (byGroup.has('ungrouped')) out.push({ key: 'ungrouped', name: 'UNGROUPED', devices: byGroup.get('ungrouped') }); [...byGroup.keys()].filter((k) => k !== 'ungrouped').sort((a, b) => String(groupMap.get(a)?.name || a).localeCompare(String(groupMap.get(b)?.name || b))).forEach((k) => out.push({ key: k, name: String(groupMap.get(k)?.name || 'GROUP').toUpperCase(), devices: byGroup.get(k) })); return out; }, [filteredDevices, groups]);
  const toggleGroup = (key) => { if (spinningGroup) return; setSpinningGroup(key); setTimeout(() => { setCollapsedGroups((p) => ({ ...p, [key]: !p[key] })); setSpinningGroup(null); }, 450); };
  const speedKph = (d) => { const p = positions[d.id]; if (!p || p.speed == null) return 0; return Math.round(Number(p.speed) * 1.852); };
  const sendCommand = async (type, attributes) => { await fetchOrThrow('/api/commands/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: Number(selectedId), type, attributes }) }); };
  const afterSend = (type, optimisticText) => { const msg = { id: `local-${Date.now()}`, kind: 'sent', type, text: optimisticText, time: new Date().toISOString() }; setConversation((prev) => { const next = [...prev, msg]; writeSavedConvo(selectedId, next); return next; }); loadConversation(selectedId); loadDevices(false); };
  const sendQuick = async (type) => { if (!selectedId) { showToast('Select a device', 'Select a device first.', 'warning'); return; } setQuickSending(type); try { await sendCommand(type, {}); afterSend(type, type === 'engineStop' ? 'Stop Engine' : 'Resume Engine'); showToast(type === 'engineStop' ? 'Stop Engine sent' : 'Resume Engine sent', type === 'engineStop' ? `Stop Engine sent to ${selectedDevice?.name || 'device'}. The engine will stop.` : `Resume Engine sent to ${selectedDevice?.name || 'device'}. The engine is restored.`, 'success'); } catch (e) { showToast('Could not send', 'The backend rejected the command. The tracker may not support it.', 'error'); } setQuickSending(''); };
  const send = async () => {
    if (!selectedId) { showToast('Select a device', 'Select a device first.', 'warning'); return; }
    if (!selectedType) { showToast('Select a command', 'Select a command first.', 'warning'); return; }
    if (selectedType === 'custom' && !customMessage.trim()) { showToast('Type a message', 'Type the message first, then send.', 'warning'); return; }
    let attributes = {};
    if (selectedType === 'custom') attributes = { data: customMessage.trim() }; else if (selectedType === 'engineStop' || selectedType === 'engineResume') attributes = {}; else attrs.forEach(({ key, value }) => { const k = String(key || '').trim(); if (k) attributes[k] = String(value ?? ''); });
    const optimisticText = selectedType === 'custom' ? customMessage.trim() : sentTextFor({ type: selectedType, attributes });
    setSending(true);
    try { await sendCommand(selectedType, attributes); if (selectedType === 'custom') setCustomMessage(''); afterSend(selectedType, optimisticText); showToast(selectedType === 'custom' ? 'Message sent' : `${labelFor(selectedType)} sent`, selectedType === 'custom' ? `Your message was sent to ${selectedDevice?.name || 'device'}.` : `${labelFor(selectedType)} was sent to ${selectedDevice?.name || 'device'}.`, 'success'); } catch (e) { showToast('Could not send', 'The backend rejected the command.', 'error'); }
    setSending(false);
  };
  const lastSent = [...conversation].reverse().find((m) => m.kind === 'sent');
  const hasReplyAfterLastSent = lastSent ? conversation.some((m) => m.kind === 'reply' && new Date(m.time || 0) >= new Date(lastSent.time || 0)) : false;
  const waitingForReply = !!lastSent && !hasReplyAfterLastSent && (Date.now() - new Date(lastSent.time || 0).getTime()) < 2 * 60 * 1000;
  return (
    <PageShell icon={TerminalOutlinedIcon} title="Send Command" action={<IconButton size="small" onClick={() => loadDevices(false)} aria-label="Refresh devices" sx={{ border: `1px solid ${BORDER}`, borderRadius: '8px' }}><RefreshIcon sx={{ fontSize: 18, color: TEXT }} /></IconButton>}>
      {toast ? (<Box sx={{ position: 'fixed', top: 16, right: 16, zIndex: 30000, display: 'flex', gap: 1, alignItems: 'flex-start', maxWidth: 340, backgroundColor: '#fff', border: `1.5px solid ${toast.kind === 'error' ? '#DF1B41' : toast.kind === 'warning' ? '#ED8A00' : PRIMARY}`, borderRadius: '10px', boxShadow: '0 8px 24px rgba(15,23,42,0.18)', px: 1.5, py: 1.25, ...FONT }}>{toast.kind === 'error' ? <CloseIcon sx={{ color: '#DF1B41', fontSize: '20px', flexShrink: 0, mt: '1px' }} /> : <CheckCircleIcon sx={{ color: toast.kind === 'warning' ? '#ED8A00' : PRIMARY, fontSize: '20px', flexShrink: 0, mt: '1px' }} />}<Box sx={{ minWidth: 0, flex: 1 }}><Typography sx={{ fontSize: '13px', fontWeight: 700, color: TEXT, ...FONT }}>{toast.title}</Typography>{toast.text ? <Typography sx={{ fontSize: '12px', color: TEXT2, ...FONT }}>{toast.text}</Typography> : null}</Box><IconButton size="small" onClick={() => setToast(null)} sx={{ p: 0.25, flexShrink: 0 }}><CloseIcon sx={{ fontSize: '16px' }} /></IconButton></Box>) : null}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: 'stretch', width: '100%', flex: 1, minHeight: 0, overflowY: { xs: 'auto', md: 'hidden' } }}>
        <Paper elevation={0} sx={{ width: { xs: '100%', md: 310 }, height: { xs: 340, md: 'auto' }, flexShrink: 0, borderRadius: 0, borderRight: { md: `1px solid ${BORDER}` }, borderBottom: { xs: `1px solid ${BORDER}`, md: 'none' }, overflow: 'hidden', backgroundColor: SURFACE, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ px: 1.5, pt: 1.25, pb: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Typography sx={{ fontSize: '11px', fontWeight: 700, color: TEXT2, textTransform: 'uppercase', letterSpacing: '0.04em', ...FONT }}>Units</Typography>{loadingDevices ? <CircularProgress size={16} sx={{ color: PRIMARY, ml: 'auto' }} /> : null}</Box>
            <Box sx={{ display: 'flex', alignItems: 'center', backgroundColor: SURFACE, borderRadius: '999px', px: '12px', height: '32px', border: `1.5px solid ${PRIMARY}`, width: '100%', '&:focus-within': { boxShadow: '0 0 0 3px rgba(38,174,181,0.15)' } }}><SearchIcon sx={{ color: MUTED, fontSize: '16px', mr: 0.8, flexShrink: 0 }} /><InputBase placeholder="Search unit..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1, minWidth: 0, fontSize: '12px', fontWeight: 500, color: TEXT, ...FONT }} /></Box>
          </Box>
          <Box sx={{ flex: 1, overflowY: 'auto', px: 1, pb: 1, display: 'flex', flexDirection: 'column', gap: 0.6 }}>
            {loadingDevices && devices.length === 0 ? (<Box sx={{ py: 5, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}><CircularProgress size={36} sx={{ color: PRIMARY }} /><Typography sx={{ fontSize: '12px', color: TEXT2, ...FONT }}>Loading units...</Typography></Box>) : grouped.length === 0 ? (<Typography sx={{ px: 1, py: 3, fontSize: '12px', color: TEXT2, textAlign: 'center', ...FONT }}>No units found.</Typography>) : grouped.map((grp) => (
              <Box key={grp.key}>
                <Box onClick={() => toggleGroup(grp.key)} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 0.5, py: 0.5, cursor: spinningGroup ? 'wait' : 'pointer' }}>
                  {spinningGroup === grp.key ? <CircularProgress size={16} sx={{ color: PRIMARY, flexShrink: 0 }} /> : <ExpandMoreIcon sx={{ fontSize: '18px', color: TEXT, transform: collapsedGroups[grp.key] ? 'rotate(-90deg)' : 'none', transition: 'transform 0.45s' }} />}
                  <Typography sx={{ fontSize: '12px', fontWeight: 700, color: TEXT, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...FONT }}>{grp.name}</Typography>
                  <Chip label={grp.devices.length} size="small" sx={{ height: '20px', minWidth: '24px', fontSize: '11px', fontWeight: 700, backgroundColor: SOFT, color: TEXT2, ...FONT }} />
                </Box>
                {collapsedGroups[grp.key] ? null : (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.6 }}>
                    {grp.devices.map((d) => { const active = String(d.id) === String(selectedId); const online = String(d.status || '').toLowerCase() === 'online'; const kph = speedKph(d); const idText = identifierFor(d); return (
                      <Box key={d.id} onClick={() => selectDevice(d)} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.25, py: 0.7, cursor: 'pointer', borderRadius: '10px', border: active ? `1.5px solid ${PRIMARY}` : `1px solid ${BORDER}`, backgroundColor: SURFACE, boxShadow: active ? '0 2px 8px rgba(38,174,181,0.12)' : 'none' }}>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography sx={{ fontSize: '12.5px', fontWeight: 700, color: TEXT, lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...FONT }}>{d.name || d.uniqueId}</Typography>
                          <Typography sx={{ fontSize: '10.5px', fontWeight: 500, color: TEXT2, lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...FONT }}>{idText}{!online ? <Box component="span" sx={{ color: '#DF1B41', fontWeight: 600 }}>  ·  Not Connected</Box> : null}</Typography>
                        </Box>
                        <Typography sx={{ fontSize: '11.5px', fontWeight: 700, color: TEXT, lineHeight: 1.2, flexShrink: 0, ...FONT }}>{kph} kph</Typography>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: online ? PRIMARY : '#DF1B41', flexShrink: 0 }} />
                      </Box>
                    ); })}
                  </Box>
                )}
              </Box>
            ))}
          </Box>
        </Paper>
        <Paper elevation={0} sx={{ flex: 1, minWidth: 0, borderRadius: 0, backgroundColor: SURFACE, p: 2, overflowY: { md: 'auto' }, display: 'flex', flexDirection: 'column', gap: 1.25, minHeight: { xs: 520, md: 0 }, ...FONT }}>
          {!selectedDevice ? (<Typography sx={{ fontSize: '12px', color: TEXT2, ...FONT }}>Select a unit on the left to send a command.</Typography>) : (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}><Typography sx={{ fontSize: '14px', fontWeight: 700, color: TEXT, ...FONT }}>{selectedDevice.name}</Typography><Chip label={selectedDevice.uniqueId} size="small" sx={{ height: '20px', fontSize: '10px', fontWeight: 650, backgroundColor: SOFT, color: TEXT2, ...FONT }} /><Chip label="Conversation resets after 24 hours" size="small" sx={{ height: '20px', fontSize: '10px', fontWeight: 650, backgroundColor: SOFT, color: TEXT2, ...FONT }} /></Box>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}><Button variant="contained" onClick={() => sendQuick('engineStop')} disabled={!!quickSending || sending} sx={{ flex: 1, minWidth: 140, height: '42px', fontSize: '13px', fontWeight: 700, textTransform: 'none', borderRadius: '8px', backgroundColor: '#DF1B41', boxShadow: 'none', '&:hover': { backgroundColor: '#B91436', boxShadow: 'none' }, ...FONT }}>Stop Engine</Button><Button variant="contained" onClick={() => sendQuick('engineResume')} disabled={!!quickSending || sending} sx={{ flex: 1, minWidth: 140, height: '42px', fontSize: '13px', fontWeight: 700, textTransform: 'none', borderRadius: '8px', backgroundColor: '#2E7D32', boxShadow: 'none', '&:hover': { backgroundColor: '#256B28', boxShadow: 'none' }, ...FONT }}>Resume Engine</Button></Box>
              {loadingTypes ? (<Typography sx={{ fontSize: '11px', color: TEXT2, ...FONT }}>Loading commands...</Typography>) : (<TextField select label="Command" value={selectedType} onChange={(e) => setSelectedType(e.target.value)} fullWidth size="small" sx={fieldSx}><MenuItem value="" disabled>Choose a command</MenuItem>{sortedTypes.map((t) => { const v = String(t?.type || t); return <MenuItem key={v} value={v}>{labelFor(v)}</MenuItem>; })}</TextField>)}
              <Box ref={scrollRef} sx={{ flex: 1, minHeight: 180, maxHeight: 340, overflowY: 'auto', border: `1.5px solid ${BORDER}`, borderRadius: '10px', backgroundColor: SOFT, p: 1.25, display: 'flex', flexDirection: 'column', gap: 1 }}>
                {conversation.length === 0 ? (<Box sx={{ m: 'auto', textAlign: 'center' }}><Typography sx={{ fontSize: '12px', fontWeight: 600, color: TEXT, ...FONT }}>No messages in the last 24 hours</Typography><Typography sx={{ fontSize: '11px', color: TEXT2, ...FONT }}>Send a command below - the device reply will appear here.</Typography></Box>) : conversation.map((m) => m.kind === 'sent' ? (<Box key={m.id} sx={{ alignSelf: 'flex-end', maxWidth: '82%' }}><Typography sx={{ fontSize: '10px', color: TEXT2, textAlign: 'right', mb: 0.25, ...FONT }}>{m.type === 'custom' ? 'Custom message' : labelFor(m.type)}  ·  {fmtTime(m.time)}</Typography><Box sx={{ backgroundColor: PRIMARY, color: '#fff', borderRadius: '14px 14px 4px 14px', px: 1.5, py: 1, fontSize: '13px', lineHeight: 1.4, wordBreak: 'break-word', ...FONT }}>{m.text}</Box><Typography sx={{ fontSize: '10px', color: TEXT2, textAlign: 'right', mt: 0.25, ...FONT }}>Sent</Typography></Box>) : (<Box key={m.id} sx={{ alignSelf: 'flex-start', maxWidth: '82%' }}><Typography sx={{ fontSize: '10px', color: TEXT2, mb: 0.25, ...FONT }}>Device reply  ·  {fmtTime(m.time)}</Typography><Box sx={{ backgroundColor: '#fff', color: TEXT, border: `1.5px solid ${BORDER}`, borderRadius: '14px 14px 14px 4px', px: 1.5, py: 1, fontSize: '13px', lineHeight: 1.4, wordBreak: 'break-word', ...FONT }}>{m.text}</Box></Box>))}
                {waitingForReply ? (<Typography sx={{ fontSize: '11px', color: TEXT2, ...FONT }}>Waiting for device reply...</Typography>) : null}
              </Box>
              {selectedType === 'custom' ? (<><TextField label="Message" value={customMessage} onChange={(e) => setCustomMessage(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} fullWidth multiline rows={3} placeholder="Type the message to send to the tracker..." helperText="Enter sends. Shift + Enter for a new line. This message is sent as the custom command." sx={{ ...fieldSx, '& .MuiOutlinedInput-root': { height: 'auto', minHeight: '82px', alignItems: 'flex-start' }, '& .MuiOutlinedInput-input': { padding: '10px 12px' } }} /><Button variant="contained" startIcon={<SendIcon />} onClick={send} disabled={sending || !customMessage.trim()} sx={{ alignSelf: 'flex-end', height: '38px', px: 2.5, fontSize: '13px', fontWeight: 650, textTransform: 'none', borderRadius: '8px', backgroundColor: PRIMARY, boxShadow: 'none', '&:hover': { backgroundColor: PRIMARY, boxShadow: 'none' }, ...FONT }}>Send message</Button></>) : selectedType ? (<><Typography sx={{ fontSize: '12px', fontWeight: 600, color: TEXT, ...FONT }}>Attributes</Typography>{attrs.map((row, i) => (<Box key={i} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}><TextField label="Name" value={row.key} onChange={(e) => { const n = [...attrs]; n[i] = { ...n[i], key: e.target.value }; setAttrs(n); }} fullWidth size="small" sx={fieldSx} /><TextField label="Value" value={row.value} onChange={(e) => { const n = [...attrs]; n[i] = { ...n[i], value: e.target.value }; setAttrs(n); }} fullWidth size="small" sx={fieldSx} /><IconButton size="small" onClick={() => setAttrs(attrs.filter((_, j) => j !== i))} aria-label="Remove attribute" sx={{ border: `1.5px solid ${BORDER}`, borderRadius: '6px', flexShrink: 0 }}><CloseIcon sx={{ fontSize: '16px' }} /></IconButton></Box>))}<Button startIcon={<AddIcon />} onClick={() => setAttrs([...attrs, { key: '', value: '' }])} sx={{ alignSelf: 'flex-start', fontSize: '12px', fontWeight: 600, color: PRIMARY, textTransform: 'none', ...FONT }}>Add attribute</Button><Button variant="contained" startIcon={<SendIcon />} onClick={send} disabled={sending} sx={{ alignSelf: 'flex-end', height: '38px', px: 2.5, fontSize: '13px', fontWeight: 650, textTransform: 'none', borderRadius: '8px', backgroundColor: PRIMARY, boxShadow: 'none', '&:hover': { backgroundColor: PRIMARY, boxShadow: 'none' }, ...FONT }}>Send command</Button></>) : null}
            </>
          )}
        </Paper>
      </Box>
    </PageShell>
  );
}