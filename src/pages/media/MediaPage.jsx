import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, MenuItem, Select, Typography } from '@mui/material';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import { BRAND } from '../../brand/brand';
import { Toast, useToast } from '../../forms';
import { PageShell, Toolbar, PageBody, DataTable } from '../../layout/PageKit';
const PRIMARY = BRAND.primary || '#20AAB2';
const TEXT = 'var(--tl-text-primary, #30313D)';
const TEXT_SECONDARY = 'var(--tl-text-secondary, #6B7485)';
const BORDER = 'var(--tl-border, #DDE3E8)';
const fontStyle = { fontFamily: 'var(--tl-font-sans, Inter, sans-serif) !important' };
const api = (url, opts = {}) => fetch(url, { credentials: 'include', headers: { Accept: 'application/json', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }, ...opts });
const toArr = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
const fmtDateTime = (t) => { if (!t) return '—'; const d = new Date(t); return Number.isNaN(d.getTime()) ? String(t) : d.toLocaleString(); };

export default function MediaPage() {
  const { toast, notify, closeToast } = useToast();
  const [devices, setDevices] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [mediaItems, setMediaItems] = useState([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const loadDevices = useCallback(async () => {
    setLoading(true); setError('');
    try { const res = await api('/api/devices'); if (!res.ok) throw new Error('devices failed'); setDevices(toArr(await res.json())); } catch { setError('Could not load units from the server.'); } finally { setLoading(false); }
  }, []);
  useEffect(() => { loadDevices(); }, [loadDevices]);
  const loadMedia = useCallback(async (device) => {
    setSelected(device); setMediaItems([]); setMediaLoading(true);
    try {
      const res = await api(`/api/events?deviceId=${device.id}&type=alarm`);
      if (res.ok) { const list = toArr(await res.json()); setMediaItems(list.filter((e) => e?.attributes?.file || e?.attributes?.media).slice(0, 50)); }
    } catch {} finally { setMediaLoading(false); }
  }, []);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return devices.filter((d) => {
      if (statusFilter && String(d.status || '') !== statusFilter) return false;
      return !q || [d.name, d.uniqueId, d.model, d.category].some((v) => String(v || '').toLowerCase().includes(q));
    }).sort((a, b) => (a?.name || '').localeCompare(b?.name || ''));
  }, [devices, search, statusFilter]);
  return (
    <PageShell icon={PhotoCameraOutlinedIcon} title="Camera / Media">
      <Toolbar search={search} onSearch={setSearch} placeholder="Search units">
        <Select displayEmpty value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} renderValue={(v) => v || 'All status'} inputProps={{ 'aria-label': 'Status' }} sx={{ height: 36, borderRadius: '10px', fontSize: 13, textTransform: 'capitalize', '& fieldset': { borderColor: BORDER } }}>
          <MenuItem value="">All status</MenuItem>
          <MenuItem value="online">Online</MenuItem>
          <MenuItem value="offline">Offline</MenuItem>
          <MenuItem value="unknown">Unknown</MenuItem>
        </Select>
      </Toolbar>
      {error && (<Box role="alert" sx={{ px: '18px', py: 1, backgroundColor: '#FFF1F1', color: '#DC2626', fontSize: 13 }}>{error}</Box>)}
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: { xs: 'column', md: 'row' } }}>
        <PageBody>
          <DataTable
            columns={[
              { label: 'Unit', render: (d) => d.name },
              { label: 'Status', render: (d) => <Box component="span" sx={{ textTransform: 'capitalize' }}>{d.status || '—'}</Box> },
              { label: 'Model', hideOnSmall: true, render: (d) => d.model || '—' },
            ]}
            rows={filtered}
            loading={loading}
            empty="No units found."
            onRowClick={loadMedia}
            isSelected={(d) => selected?.id === d.id}
          />
        </PageBody>
        <Box sx={{ width: { xs: '100%', md: 320 }, maxHeight: { xs: '45%', md: 'none' }, flexShrink: 0, overflowY: 'auto', boxSizing: 'border-box', p: 2, borderLeft: { md: `1px solid ${BORDER}` }, borderTop: { xs: `1px solid ${BORDER}`, md: 'none' } }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: TEXT, mb: 1, ...fontStyle }}>{selected ? selected.name : 'Events'}</Typography>
          {!selected ? (<Typography sx={{ fontSize: 13, color: TEXT_SECONDARY, ...fontStyle }}>Select a unit to see its camera / media events.</Typography>)
          : mediaLoading ? (<Typography sx={{ fontSize: 13, color: TEXT_SECONDARY, ...fontStyle }}>Loading...</Typography>)
          : mediaItems.length === 0 ? (<Typography sx={{ fontSize: 13, color: TEXT_SECONDARY, ...fontStyle }}>No camera / media events for this unit.</Typography>)
          : mediaItems.map((e) => (
            <Box key={e.id} sx={{ py: 1, borderBottom: `1px solid ${BORDER}` }}>
              <Typography sx={{ fontSize: 13, fontWeight: 600, color: TEXT, ...fontStyle }}>{e.type || 'Event'}</Typography>
              <Typography sx={{ fontSize: 12, color: TEXT_SECONDARY, ...fontStyle }}>{fmtDateTime(e.serverTime || e.eventTime)}</Typography>
              {e.attributes?.file && (<Typography sx={{ fontSize: 12, color: PRIMARY, ...fontStyle, wordBreak: 'break-all' }}>{e.attributes.file}</Typography>)}
            </Box>
          ))}
        </Box>
      </Box>
      <Toast toast={toast} onClose={closeToast} />
    </PageShell>
  );
}