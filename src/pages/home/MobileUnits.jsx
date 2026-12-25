import React, { memo, useState } from 'react';
import { Box, InputBase, MenuItem, Paper, Select, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import AddressText from './AddressText';
import { CardArrowButton } from './HomePanels';
import { getStatusConfig } from './useHomeDevices';
import { BORDER, CARD_RADIUS, FLOAT_SHADOW, PRIMARY, scrollableSx } from './homeStyles';

const km = (m) => `${((Number(m) || 0) / 1000).toFixed(2)} km`;
const BADGE = { Online: '#15803D', Offline: '#DC2626', Expired: '#A16207' };

const Tile = ({ label, children, wide }) => (
  <Box sx={{ gridColumn: wide ? '1 / -1' : 'auto', minWidth: 0, p: '7px 10px', borderRadius: '10px', bgcolor: '#F8FAFC' }}>
    <Typography sx={{ fontSize: 11.5, color: '#64748B', lineHeight: 1.3 }}>{label}</Typography>
    <Box sx={{ fontSize: 13, fontWeight: 600, color: '#1E293B', lineHeight: 1.4, mt: '2px', fontVariantNumeric: 'tabular-nums' }}>{children}</Box>
  </Box>
);

const MobileUnits = ({ devices, total, positionsMap, statusById, todayMetersById, yesterdayMetersById,
  onLocate, search, onSearch, filter, onFilter, options }) => {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <Paper elevation={0} sx={{ flex: collapsed ? '0 0 auto' : '1 0 360px', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', border: `1px solid ${BORDER}`, borderRadius: CARD_RADIUS, boxShadow: FLOAT_SHADOW }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: '12px 16px 10px', flexShrink: 0 }}>
        <Typography sx={{ fontSize: 15, fontWeight: 600, color: '#1E293B', letterSpacing: '-0.01em' }}>Units</Typography>
        <Box sx={{ px: 1, borderRadius: '6px', bgcolor: '#F1F5F9', color: '#334155', fontSize: 12, fontWeight: 600, lineHeight: '22px' }}>{total}</Box>
        <Box sx={{ ml: 'auto' }}>
          <CardArrowButton collapsed={collapsed} onClick={() => setCollapsed((c) => !c)} label="Toggle Units" />
        </Box>
      </Box>

      {!collapsed && (
        <Box sx={{ display: 'flex', gap: 1, px: '12px', pb: '10px', flexShrink: 0 }}>
          <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 0.75, px: 1.25, height: 38, borderRadius: '10px', bgcolor: '#fff', border: `1px solid ${BORDER}`, '&:focus-within': { borderColor: PRIMARY, boxShadow: `0 0 0 1px ${PRIMARY}` } }}>
            <SearchIcon sx={{ fontSize: 18, color: '#64748B' }} />
            {/* 16px stops iPhones zooming in on focus */}
            <InputBase value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Search units" sx={{ flex: 1, minWidth: 0, fontSize: 16 }} />
            {search && (
              <Box component="button" type="button" aria-label="Clear search" onClick={() => onSearch('')} sx={{ display: 'flex', p: 0.5, border: 0, bgcolor: 'transparent', color: '#64748B' }}>
                <CloseIcon sx={{ fontSize: 16 }} />
              </Box>
            )}
          </Box>
          <Select value={filter} onChange={(e) => onFilter(e.target.value)} sx={{ height: 38, width: 100, flexShrink: 0, fontSize: 13, borderRadius: '10px' }}>
            {options.map((o) => <MenuItem key={o.key} value={o.key} sx={{ fontSize: 13 }}>{o.label}</MenuItem>)}
          </Select>
        </Box>
      )}

      {!collapsed && (
        <>
          <Box sx={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', px: '12px', pb: '10px', display: 'flex', flexDirection: 'column', gap: 1, ...scrollableSx }}>
            {devices.map((d) => {
              const pos = positionsMap[d.id];
              const cfg = getStatusConfig(statusById[d.id]);
              return (
                <Box key={d.id} onClick={() => onLocate(d.id)} sx={{ flexShrink: 0, p: '10px', border: `1px solid ${BORDER}`, borderLeft: `3px solid ${cfg.main}`, borderRadius: '12px', bgcolor: '#fff', '&:active': { bgcolor: '#F8FAFC' } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 0.75 }}>
                    <Typography noWrap sx={{ fontSize: 13, fontWeight: 600, color: '#1E293B' }}>{d.name || d.uniqueId}</Typography>
                    <Box sx={{ flexShrink: 0, px: 1, borderRadius: '6px', fontSize: 12, fontWeight: 600, lineHeight: '20px', color: '#fff', bgcolor: BADGE[cfg.connection] }}>{cfg.connection}</Box>
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    <Tile label="Status">
                      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '5px', px: 0.75, borderRadius: '6px', bgcolor: cfg.bg, color: cfg.text, border: `1px solid ${cfg.border}` }}>
                        <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: cfg.main }} />
                        {cfg.title}
                      </Box>
                    </Tile>
                    <Tile label="Speed">{Math.round((Number(pos?.speed) || 0) * 1.852)} km/h</Tile>
                    <Tile label="Distance Covered Today">{km(todayMetersById[d.id])}</Tile>
                    <Tile label="Distance Covered Yesterday">{km(yesterdayMetersById[d.id])}</Tile>
                    <Tile label="Current Location" wide>
                      <AddressText position={pos} lines={2} />
                    </Tile>
                  </Box>
                </Box>
              );
            })}
            {!devices.length && (
              <Typography sx={{ py: 3, textAlign: 'center', fontSize: 12, color: '#64748B' }}>No units match. Clear the search or choose All.</Typography>
            )}
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', px: '10px', py: 0.75, borderTop: `1px solid ${BORDER}`, fontSize: 12, color: '#64748B', flexShrink: 0 }}>
            <span>Showing {devices.length ? 1 : 0} - {devices.length} of {total} Units</span>
            <span>{options.find((o) => o.key === filter)?.label}</span>
          </Box>
        </>
      )}
    </Paper>
  );
};

export default memo(MobileUnits);
