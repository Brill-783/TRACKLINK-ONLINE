import React, { memo } from 'react';
import { Box } from '@mui/material';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import NavigationIcon from '@mui/icons-material/Navigation';
import RemoveIcon from '@mui/icons-material/Remove';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { PRIMARY } from './objectsShared';

const ICON_SX = { fontSize: 12 };

const TABS = [
  {
    key: 'all',
    label: 'All',
    bg: '#F1F5F9',
    fg: '#334155',
    node: <FiberManualRecordIcon sx={{ fontSize: 8 }} />,
  },
  {
    key: 'moving',
    label: 'Moving',
    bg: '#07804A',
    fg: '#FFFFFF',
    node: <NavigationIcon sx={{ ...ICON_SX, transform: 'rotate(45deg)' }} />,
  },
  {
    key: 'parked',
    label: 'Parked',
    bg: '#0B6FC8',
    fg: '#FFFFFF',
    node: 'P',
  },
  {
    key: 'offline',
    label: 'Offline',
    bg: '#DC3438',
    fg: '#FFFFFF',
    node: '!',
  },
  {
    key: 'notConnected',
    label: 'Not connected',
    bg: '#DC2626',
    fg: '#FFFFFF',
    node: <RemoveIcon sx={ICON_SX} />,
  },
  {
    key: 'expired',
    label: 'Expired',
    bg: '#E69608',
    fg: '#FFFFFF',
    node: <WarningAmberIcon sx={ICON_SX} />,
  },
];

const ObjectsStatusTabs = ({ value, counts, onChange }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
      bgcolor: '#F8FAFC',
      borderTop: '1px solid #E2E8F0',
      borderBottom: '1px solid #E2E8F0',
    }}
  >
    {TABS.map((tab) => {
      const active = value === tab.key;
      return (
        <Box
          key={tab.key}
          component="button"
          type="button"
          title={tab.label}
          aria-pressed={active}
          onClick={() => onChange(tab.key)}
          sx={{
            border: 0,
            background: 'transparent',
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            minWidth: 0,
            gap: '2px',
            pt: '5px',
            pb: 0,
            fontFamily: 'inherit',
            borderBottom: `2px solid ${active ? PRIMARY : 'transparent'}`,
            '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.03)' },
          }}
        >
          <Box
            sx={{
              width: 18,
              height: 18,
              borderRadius: '4px',
              bgcolor: tab.bg,
              color: tab.fg,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 10.5,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {tab.node}
          </Box>
          <Box
            sx={{
              fontSize: 11,
              lineHeight: 1.2,
              color: active ? '#0F172A' : '#475569',
              fontWeight: active ? 700 : 500,
              pb: '3px',
            }}
          >
            {counts?.[tab.key] || 0}
          </Box>
        </Box>
      );
    })}
  </Box>
);

export default memo(ObjectsStatusTabs);