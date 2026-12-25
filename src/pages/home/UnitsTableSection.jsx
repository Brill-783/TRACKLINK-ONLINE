import React, { memo } from 'react';
import {
  Box,
  Chip,
  IconButton,
  InputBase,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import DirectionsCarRoundedIcon from '@mui/icons-material/DirectionsCarRounded';
import UnitAddress from './UnitAddress';
import { CardArrowButton } from './HomePanels';
import { getStatusConfig } from './useHomeDevices';
import {
  BORDER,
  CARD_RADIUS,
  COLUMNS,
  CONTROL_H,
  FLOAT_BG,
  FLOAT_SHADOW,
  FONT,
  HEAD_H,
  PRIMARY,
  ROW_H,
  scrollableSx,
} from './homeStyles';

const cellBorder = `1px solid ${BORDER}`;

const dotBadge = (bg, color, border) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: 24,
  px: '8px',
  fontSize: 12,
  fontWeight: 500,
  fontFamily: FONT,
  bgcolor: bg,
  color,
  border: `1px solid ${border}`,
  borderRadius: '6px',
  whiteSpace: 'nowrap',
});

const solidPill = (bg) => ({
  height: 24,
  fontSize: 12,
  fontWeight: 600,
  fontFamily: FONT,
  bgcolor: bg,
  color: '#fff',
  borderRadius: '6px',
  '& .MuiChip-label': { px: '8px' },
});

const DeviceRow = memo(
  ({ device, position, status, todayMeters, yesterdayMeters, onLocate, t, selected }) => {
    const cfg = getStatusConfig(status);
    const speedKmh = position ? Math.round((Number(position.speed) || 0) * 1.852) : 0;
    const fmt = (m) => (m == null ? '0.00 km' : `${(Number(m) / 1000).toFixed(2)} km`);

    return (
      <TableRow
        hover
        onClick={() => onLocate && onLocate(device.id)}
        sx={{
          cursor: 'pointer',
          height: ROW_H,
          bgcolor: selected ? '#EFF6FF' : 'inherit',
          '&:hover': { bgcolor: selected ? '#EFF6FF' : '#F8FAFC' },
        }}
      >
        <TableCell
          sx={{
            borderBottom: cellBorder,
            borderRight: cellBorder,
            px: { xs: '10px', md: '14px' },
            py: 0,
            fontSize: 13,
            fontWeight: 500,
            color: '#1E293B',
            fontFamily: FONT,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: 230,
          }}
        >
          {device.name || device.uniqueId}
        </TableCell>
        <TableCell
          sx={{
            borderBottom: cellBorder,
            borderRight: cellBorder,
            px: { xs: '10px', md: '14px' },
            py: 0,
          }}
        >
          <Chip
            size="small"
            label={cfg.connection}
            sx={solidPill(
              cfg.connection === 'Online'
                ? '#16A34A'
                : cfg.connection === 'Expired'
                  ? '#CA8A04'
                  : '#DC2626',
            )}
          />
        </TableCell>
        <TableCell
          sx={{
            borderBottom: cellBorder,
            borderRight: cellBorder,
            px: { xs: '10px', md: '14px' },
            py: 0,
          }}
        >
          <Box component="span" sx={dotBadge(cfg.bg, cfg.text, cfg.border)}>
            <Box
              component="span"
              sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: cfg.main }}
            />
            {cfg.title}
          </Box>
        </TableCell>
        <TableCell
          sx={{
            borderBottom: cellBorder,
            borderRight: cellBorder,
            px: { xs: '10px', md: '14px' },
            py: 0,
            fontSize: 13,
            color: '#334155',
            fontFamily: FONT,
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          }}
        >
          {speedKmh} km/h
        </TableCell>
        <TableCell
          sx={{
            borderBottom: cellBorder,
            borderRight: cellBorder,
            px: { xs: '10px', md: '14px' },
            py: 0,
            fontSize: 13,
            color: '#334155',
            fontFamily: FONT,
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          }}
        >
          {fmt(todayMeters)}
        </TableCell>
        <TableCell
          sx={{
            borderBottom: cellBorder,
            borderRight: cellBorder,
            px: { xs: '10px', md: '14px' },
            py: 0,
            fontSize: 13,
            color: '#334155',
            fontFamily: FONT,
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          }}
        >
          {fmt(yesterdayMeters)}
        </TableCell>
        <TableCell
          sx={{
            borderBottom: cellBorder,
            px: { xs: '10px', md: '14px' },
            py: 0,
            fontSize: 13,
            color: '#334155',
            fontFamily: FONT,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: 340,
          }}
        >
          <Box sx={{ maxWidth: 312 }}>
            <UnitAddress position={position} />
          </Box>
        </TableCell>
      </TableRow>
    );
  },
);

const UnitsTableSection = memo(
  ({
    collapsed,
    onToggleCollapse,
    filteredDevices,
    userDevicesCount,
    positionsMap,
    statusById,
    todayMetersById,
    yesterdayMetersById,
    onLocate,
    t,
    selectedDeviceId,
    searchQuery,
    onSearchChange,
    onClearSearch,
    statusFilter,
    onStatusFilterChange,
    filterChips,
  }) => (
    <Paper
      elevation={0}
      sx={{
        flex: '1 1 auto',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        border: `1px solid ${BORDER}`,
        borderRadius: CARD_RADIUS,
        bgcolor: FLOAT_BG,
        boxShadow: FLOAT_SHADOW,
        pointerEvents: 'auto',
        fontFamily: FONT,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          px: { xs: '12px', md: '16px' },
          py: 1.25,
          flexWrap: 'wrap',
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mr: 0.5 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: '#1E293B' }}>
            Units
          </Typography>
          <Chip
            size="small"
            label={userDevicesCount}
            sx={{
              height: 22,
              fontSize: 12,
              fontWeight: 600,
              bgcolor: '#E0F2F1',
              color: '#0F766E',
              borderRadius: '6px',
            }}
          />
        </Box>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            height: CONTROL_H,
            flex: '1 1 280px',
            maxWidth: 360,
            px: 1.5,
            border: `1px solid ${BORDER}`,
            borderRadius: '999px',
            bgcolor: '#fff',
            '&:focus-within': { borderColor: PRIMARY, boxShadow: `0 0 0 1px ${PRIMARY}` },
          }}
        >
          <SearchIcon sx={{ fontSize: 18, color: '#94A3B8' }} />
          <InputBase
            value={searchQuery}
            onChange={onSearchChange}
            placeholder="Search units by name, location..."
            sx={{
              flex: 1,
              fontSize: 13,
              fontFamily: FONT,
              '& input::placeholder': { color: '#94A3B8' },
            }}
          />
          {searchQuery && (
            <IconButton size="small" onClick={onClearSearch}>
              <CloseIcon sx={{ fontSize: 16 }} />
            </IconButton>
          )}
        </Box>

        <Select
          value={statusFilter}
          onChange={onStatusFilterChange}
          IconComponent={KeyboardArrowDownRoundedIcon}
          sx={{
            height: CONTROL_H,
            minWidth: 150,
            fontSize: 13,
            fontFamily: FONT,
            borderRadius: '8px',
            '& .MuiOutlinedInput-notchedOutline': { borderColor: BORDER },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#CBD5E1' },
          }}
        >
          {filterChips.map((o) => (
            <MenuItem key={o.key} value={o.key} sx={{ fontSize: 13 }}>
              {o.label}
            </MenuItem>
          ))}
        </Select>

        <Box sx={{ ml: 'auto' }}>
          <CardArrowButton
            collapsed={collapsed}
            onClick={onToggleCollapse}
            label="Toggle Units"
          />
        </Box>
      </Box>

      {!collapsed && (
        <>
          <Box sx={{ flex: '1 1 0%', minHeight: 0, overflow: 'auto', ...scrollableSx }}>
            <Table
              stickyHeader
              sx={{
                width: '100%',
                minWidth: 860,
                borderCollapse: 'separate',
                fontFamily: FONT,
              }}
            >
              <TableHead>
                <TableRow>
                  {COLUMNS.map((col, i) => (
                    <TableCell
                      key={col.id}
                      sx={{
                        minWidth: col.minWidth,
                        height: HEAD_H,
                        fontWeight: 600,
                        fontSize: 12,
                        color: '#64748B',
                        bgcolor: '#F7F9FC',
                        borderBottom: cellBorder,
                        borderTop: cellBorder,
                        borderRight: i === COLUMNS.length - 1 ? 0 : cellBorder,
                        py: 0,
                        px: { xs: '10px', md: '14px' },
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {col.label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredDevices.length > 0 ? (
                  filteredDevices.map((d) => (
                    <DeviceRow
                      key={d.id}
                      device={d}
                      position={positionsMap[d.id]}
                      status={statusById[d.id]}
                      todayMeters={todayMetersById[d.id]}
                      yesterdayMeters={yesterdayMetersById[d.id]}
                      onLocate={onLocate}
                      t={t}
                      selected={selectedDeviceId === d.id}
                    />
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={COLUMNS.length}
                      align="center"
                      sx={{ py: 6, color: '#94A3B8' }}
                    >
                      <DirectionsCarRoundedIcon
                        sx={{ fontSize: 36, opacity: 0.6, mb: 0.5 }}
                      />
                      <Typography sx={{ fontSize: 12 }}>
                        No fleet units match your selected filter or search criteria.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Box>

          <Box
            component="footer"
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              px: { xs: '12px', md: '16px' },
              py: 1.25,
              borderTop: `1px solid ${BORDER}`,
              bgcolor: '#fff',
              flexShrink: 0,
            }}
          >
            <Typography noWrap sx={{ fontSize: 12, color: '#64748B' }}>
              {t('tlHomeShowing', 'Showing {from} - {to} of {total} Units', {
                from: filteredDevices.length ? 1 : 0,
                to: filteredDevices.length,
                total: userDevicesCount,
              })}
            </Typography>
            <Typography noWrap sx={{ fontSize: 12, color: '#64748B' }}>
              All
            </Typography>
          </Box>
        </>
      )}
    </Paper>
  ),
);

export default UnitsTableSection;