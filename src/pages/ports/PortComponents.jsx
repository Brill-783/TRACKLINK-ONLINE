import React, { useState } from 'react';
import {
  Box,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  TableCell,
  TableRow,
  Typography,
} from '@mui/material';
import ArrowDropUpIcon from '@mui/icons-material/ArrowDropUp';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import MoreVertIcon from '@mui/icons-material/MoreVert';

import { COLORS, STATUS_STYLES, fontStyle } from './portTheme';
import { statusLabel } from './portUtils';

export const StatusPill = ({ active }) => {
  const label = statusLabel(active);

  return (
    <Chip
      label={label}
      size="small"
      sx={{
        height: 22,
        minWidth: 58,
        px: 0.5,
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: '0.01em',
        borderRadius: '4px',
        '& .MuiChip-label': {
          px: '7px',
          lineHeight: 1.2,
        },
        ...STATUS_STYLES[label],
        ...fontStyle,
      }}
    />
  );
};

export const SortIcon = ({ active, dir }) => (
  <Box
    component="span"
    sx={{
      display: 'inline-flex',
      flexDirection: 'column',
      lineHeight: 0,
      mr: 0.5,
      verticalAlign: 'middle',
      color: active ? COLORS.text : COLORS.textMuted,
    }}
  >
    <ArrowDropUpIcon
      sx={{ fontSize: 14, mb: '-6px', opacity: active && dir === 'asc' ? 1 : 0.4 }}
    />
    <ArrowDropDownIcon
      sx={{ fontSize: 14, mt: '-6px', opacity: active && dir === 'desc' ? 1 : 0.4 }}
    />
  </Box>
);

const RowActions = ({ onEdit }) => {
  const [anchor, setAnchor] = useState(null);

  const close = () => setAnchor(null);

  return (
    <>
      <IconButton
        size="small"
        aria-label="Port actions"
        onClick={(event) => {
          event.stopPropagation();
          setAnchor(event.currentTarget);
        }}
        sx={{ color: COLORS.textSecondary }}
      >
        <MoreVertIcon sx={{ fontSize: 18 }} />
      </IconButton>

      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        onClick={(event) => event.stopPropagation()}
      >
        <MenuItem
          dense
          onClick={() => {
            close();
            onEdit();
          }}
          sx={{ fontSize: 13, ...fontStyle }}
        >
          Edit
        </MenuItem>
      </Menu>
    </>
  );
};

const cellSx = {
  py: '8px',
  px: '12px',
  fontSize: '13px',
  fontWeight: 500,
  color: COLORS.text,
  verticalAlign: 'middle',
  borderBottom: `1px solid ${COLORS.border}`,
  ...fontStyle,
};

export const PortRow = React.memo(({ item, onEdit }) => (
  <TableRow hover sx={{ '& td': cellSx }}>
    <TableCell sx={{ width: 130 }}>
      <StatusPill active={item.active} />
    </TableCell>

    <TableCell sx={{ width: 140, fontVariantNumeric: 'tabular-nums' }}>
      {item.port}
    </TableCell>

    <TableCell>
      {item.name}
      {item.childPorts.length > 0 && (
        <Typography
          component="span"
          sx={{ ml: 1, fontSize: 11, color: COLORS.textSecondary, ...fontStyle }}
        >
          ({item.childPorts.map((c) => `${c.name}: ${c.port}`).join(', ')})
        </Typography>
      )}
    </TableCell>

    <TableCell sx={{ width: 140 }}>{item.extra.length}</TableCell>

    <TableCell align="right" sx={{ width: 56, py: '2px !important' }}>
      <RowActions onEdit={() => onEdit(item)} />
    </TableCell>
  </TableRow>
));

export const PortCard = React.memo(({ item, onEdit }) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 1,
      p: 1,
      border: `1px solid ${COLORS.border}`,
      borderRadius: '9px',
      backgroundColor: COLORS.surface,
      ...fontStyle,
    }}
  >
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        minWidth: 0,
        flexWrap: 'wrap',
      }}
    >
      <StatusPill active={item.active} />

      <Typography
        sx={{
          fontWeight: 650,
          fontSize: '12.5px',
          color: COLORS.text,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {item.port}
      </Typography>

      <Typography
        sx={{ fontSize: 12, color: COLORS.textSecondary, overflowWrap: 'anywhere' }}
      >
        {item.name}
      </Typography>

      {item.childPorts.length > 0 && (
        <Typography sx={{ fontSize: 11, color: COLORS.textSecondary }}>
          +{item.childPorts.length} sub-port{item.childPorts.length > 1 ? 's' : ''}
        </Typography>
      )}
    </Box>

    <RowActions onEdit={() => onEdit(item)} />
  </Box>
));