import React, { memo, useMemo } from 'react';
import { Box, Chip, IconButton, Paper, Tooltip, Typography } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import {
  BORDER,
  CARD_RADIUS,
  FLOAT_BG,
  FLOAT_SHADOW,
  FONT,
  TEXT_SECONDARY,
  TEXT_STRONG,
  scrollableSx,
} from './homeStyles';

const SEGMENT_ORDER = ['moving', 'parked', 'expired', 'offline'];

export const CardArrowButton = memo(({ collapsed, onClick, label = 'Toggle panel' }) => (
  <Tooltip title={label} placement="left" arrow>
    <IconButton
      size="small"
      onClick={onClick}
      aria-label={label}
      sx={{
        bgcolor: '#fff',
        border: `1px solid ${BORDER}`,
        borderRadius: '8px',
        color: '#64748B',
        width: 28,
        height: 28,
        '&:hover': { bgcolor: '#0F172A', color: '#fff', borderColor: '#0F172A' },
      }}
    >
      <KeyboardArrowDownIcon
        fontSize="small"
        sx={{
          transform: collapsed ? 'rotate(180deg)' : 'none',
          transition: 'transform 0.2s',
        }}
      />
    </IconButton>
  </Tooltip>
));

export const FleetStatusPanel = memo(
  ({
    title = 'Fleet Status Distribution',
    segments = [],
    total = 0,
    selectedKey = null,
    onSelect,
    collapsed = false,
    onToggleCollapse,
  }) => {
    const safeTotal = Number(total) || 0;

    const conic = useMemo(() => {
      if (!safeTotal) return 'conic-gradient(#E2E8F0 0 100%)';
      let acc = 0;
      const parts = [];
      const byKey = Object.fromEntries(segments.map((s) => [s.key, s]));
      for (const k of SEGMENT_ORDER) {
        const s = byKey[k];
        if (!s) continue;
        const v = Math.max(0, Number(s.value) || 0);
        if (!v) continue;
        const pct = (v / safeTotal) * 100;
        parts.push(`${s.color} ${acc}% ${acc + pct}%`);
        acc += pct;
      }
      return `conic-gradient(${parts.join(',')})`;
    }, [segments, safeTotal]);

    const legend = useMemo(
      () =>
        [...segments].sort(
          (a, b) => SEGMENT_ORDER.indexOf(a.key) - SEGMENT_ORDER.indexOf(b.key),
        ),
      [segments],
    );

    return (
      <Paper
        elevation={0}
        sx={{
          width: '100%',
          p: { xs: '14px 16px', md: '16px 18px' },
          border: `1px solid ${BORDER}`,
          borderRadius: CARD_RADIUS,
          bgcolor: FLOAT_BG,
          boxShadow: FLOAT_SHADOW,
          pointerEvents: 'auto',
          fontFamily: FONT,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
          }}
        >
          <Typography
            sx={{
              fontSize: 15,
              fontWeight: 600,
              color: TEXT_STRONG,
              letterSpacing: '-0.01em',
            }}
          >
            {title}
          </Typography>
          {onToggleCollapse && (
            <CardArrowButton
              collapsed={collapsed}
              onClick={onToggleCollapse}
              label={`Toggle ${title}`}
            />
          )}
        </Box>

        {!collapsed && (
          <Box
            sx={{
              mt: 2,
              display: 'flex',
              alignItems: 'center',
              gap: { xs: 2, md: 3 },
              flex: 1,
              minHeight: 0,
            }}
          >
            <Box
              sx={{
                position: 'relative',
                width: { xs: 128, md: 148 },
                height: { xs: 128, md: 148 },
                flexShrink: 0,
              }}
            >
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  background: conic,
                }}
              />
              <Box
                sx={{
                  position: 'absolute',
                  inset: '22%',
                  borderRadius: '50%',
                  bgcolor: '#fff',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Typography
                  sx={{
                    fontSize: 19,
                    fontWeight: 700,
                    color: TEXT_STRONG,
                    lineHeight: 1,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {safeTotal}
                </Typography>
                <Typography sx={{ fontSize: 12, color: TEXT_SECONDARY, mt: 0.4 }}>
                  Units
                </Typography>
              </Box>
            </Box>

            <Box
              sx={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.1,
              }}
            >
              {legend.map((seg) => {
                const sel = selectedKey === seg.key;
                return (
                  <Box
                    key={seg.key}
                    onClick={() => onSelect && onSelect(seg.key)}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      cursor: 'pointer',
                      px: 1,
                      py: 0.5,
                      borderRadius: '8px',
                      bgcolor: sel ? '#F1F5F9' : 'transparent',
                      '&:hover': { bgcolor: '#F8FAFC' },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                      <Box
                        sx={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          bgcolor: seg.color,
                          flexShrink: 0,
                        }}
                      />
                      <Typography
                        noWrap
                        sx={{ fontSize: 13, fontWeight: 500, color: '#334155' }}
                      >
                        {seg.label}
                      </Typography>
                    </Box>
                    <Typography
                      sx={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: TEXT_STRONG,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {Number(seg.value) || 0}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}
      </Paper>
    );
  },
);

export const AttentionPanel = memo(
  ({
    title = 'Attention',
    count = 0,
    items = [],
    formatAgo,
    noDataLabel = 'All units are online',
    onLocate,
    collapsed = false,
    onToggleCollapse,
  }) => (
    <Paper
      elevation={0}
      sx={{
        width: '100%',
        minHeight: 0,
        flex: '1 1 auto',
        display: 'flex',
        flexDirection: 'column',
        p: { xs: '14px 16px', md: '16px 18px' },
        border: `1px solid ${BORDER}`,
        borderRadius: CARD_RADIUS,
        bgcolor: FLOAT_BG,
        boxShadow: FLOAT_SHADOW,
        pointerEvents: 'auto',
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography
            sx={{
              fontSize: 15,
              fontWeight: 600,
              color: TEXT_STRONG,
              letterSpacing: '-0.01em',
            }}
          >
            {title}
          </Typography>
          <Chip
            size="small"
            label={`${Number(count) || 0} Offline`}
            sx={{
              height: 24,
              fontSize: 12,
              fontWeight: 600,
              bgcolor: '#DC2626',
              color: '#fff',
              borderRadius: '6px',
              '& .MuiChip-label': { px: '8px' },
            }}
          />
        </Box>
        {onToggleCollapse && (
          <CardArrowButton
            collapsed={collapsed}
            onClick={onToggleCollapse}
            label={`Toggle ${title}`}
          />
        )}
      </Box>

      {!collapsed && (
        <Box
          sx={{
            mt: 1.5,
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 0.6,
            ...scrollableSx,
          }}
        >
          {items.length > 0 ? (
            items.map((item) => (
              <Box
                key={item.id}
                onClick={() => onLocate && onLocate(item.id)}
                sx={{
                  px: 1.2,
                  py: 1,
                  borderRadius: '8px',
                  bgcolor: '#F8FAFC',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1,
                  cursor: 'pointer',
                  '&:hover': { bgcolor: '#EFF6FF' },
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                  <Box
                    sx={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      bgcolor: '#DC2626',
                      flexShrink: 0,
                    }}
                  />
                  <Typography
                    noWrap
                    sx={{ fontSize: 13, fontWeight: 500, color: '#1E293B' }}
                  >
                    {item.name || `Unit #${item.id}`}
                  </Typography>
                </Box>
                <Typography
                  noWrap
                  sx={{ fontSize: 12, color: TEXT_SECONDARY, flexShrink: 0 }}
                >
                  {typeof formatAgo === 'function' ? formatAgo(item.age) : '-'}
                </Typography>
              </Box>
            ))
          ) : (
            <Box
              sx={{
                py: 3,
                textAlign: 'center',
                color: '#94A3B8',
                fontSize: 12,
              }}
            >
              {noDataLabel}
            </Box>
          )}
        </Box>
      )}
    </Paper>
  ),
);

export default CardArrowButton;