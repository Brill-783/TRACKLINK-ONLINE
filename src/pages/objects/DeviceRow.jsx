import React, { memo, useCallback, useState } from 'react';
import { Box, IconButton, Menu, MenuItem, Typography } from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import NavigationIcon from '@mui/icons-material/Navigation';
import { evaluateLiveStatus } from './deviceStatus';
import { getDeviceName } from './deviceName';
import { BORDER_SUBTLE, PRIMARY, SELECTED_BG, SURFACE, TEXT, TEXT_SECONDARY } from './ObjectsShared';

const ALERT_TEXT_COLOR = '#EF4444';
const AMBER_TEXT_COLOR = '#E69608';

export const ROW_MENU = [
  ['Show history last hour', 'historyHour'],
  ['Show history today', 'historyToday'],
  ['Show history yesterday', 'historyYesterday'],
  ['Send command', 'command'],
  ['Edit', 'edit'],
  ['Follow', 'follow'],
  ['Alerts', 'alerts'],
  ['Delete', 'delete'],
];

const ROW_HEIGHT = 50;

const isImageUrlOrPath = (val) =>
  typeof val === 'string' &&
  (val.startsWith('http://') ||
    val.startsWith('https://') ||
    val.startsWith('/') ||
    val.startsWith('data:image/') ||
    /\.(png|jpg|jpeg|webp|svg|gif)(\?|$)/i.test(val));

const CATEGORY_ICONS = { car: '🚗', bike: '🏍️', truck: '🚚', suv: '🚙', pickup: '🛻', van: '🚐', generator: '⚡', plane: '✈️', ship: '🚢', semi: '🚛', tanker: '⛽', tipper: '🏗️', bus: '🚌' };
const renderSavedDeviceIcon = (device, course) => {
  const saved =
    device?.icon ||
    device?.attributes?.icon ||
    device?.category ||
    device?.attributes?.category ||
    '';

  if (isImageUrlOrPath(saved)) {
    return (
      <img
        src={saved}
        alt={device?.name || 'Unit'}
        draggable={false}
        style={{
          width: 18,
          height: 18,
          objectFit: 'contain',
          display: 'block',
        }}
      />
    );
  }

  const emojiIcon = CATEGORY_ICONS[String(saved).toLowerCase()];
  if (emojiIcon) return <Box component="span" sx={{ fontSize: 17, lineHeight: 1 }}>{emojiIcon}</Box>;
  return <NavigationIcon sx={{ fontSize: 15, transform: `rotate(${course}deg)` }} />;
};

const DeviceRow = ({ device, position, liveInfo, selected, now, onSelect, onMenu, onActions }) => {
  const [menuAnchor, setMenuAnchor] = useState(null);
  const live = liveInfo || evaluateLiveStatus(device, position, now);
  const dotColor = live.color;
  const iconColor = dotColor;
  const course = Number(position?.course) || 0;
  const subtitle = live.subtitle;
  const subtitleColor = live.status === 'expired' ? AMBER_TEXT_COLOR : live.status === 'notConnected' ? ALERT_TEXT_COLOR : TEXT_SECONDARY;
  const isRedSubtitle = live.status === 'expired' || live.status === 'notConnected';

  const handleSelect = useCallback(() => {
    onSelect?.(device?.id);
  }, [device?.id, onSelect]);

  const handleOpenMenu = useCallback(
    (e) => {
      e.stopPropagation();
      if (onActions) {
        onActions(e.currentTarget, device);
      } else {
        setMenuAnchor(e.currentTarget);
      }
    },
    [device, onActions],
  );

  const handleCloseMenu = useCallback(() => {
    setMenuAnchor(null);
  }, []);

  if (!device) return null;
  const displayName = getDeviceName(device, position);

  const rowClass = selected ? 'tlo-row sel' : 'tlo-row';

  return (
    <Box
      role="button"
      tabIndex={0}
      className={rowClass}
      onClick={handleSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleSelect();
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        if (onActions) {
          onActions(e.currentTarget, device);
        } else {
          setMenuAnchor(e.currentTarget);
        }
      }}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        height: ROW_HEIGHT,
        px: '8px',
        mb: '4px',
        borderRadius: '9px',
        border: `1px solid ${selected ? PRIMARY : BORDER_SUBTLE}`,
        bgcolor: selected ? SELECTED_BG : SURFACE,
        cursor: 'pointer',
        '&:hover': { bgcolor: selected ? SELECTED_BG : '#F9FBFD' },
        '&:focus-visible': { outline: `2px solid ${PRIMARY}`, outlineOffset: 1 },
      }}
    >
      <Box
        sx={{
          width: 30,
          height: 30,
          borderRadius: '8px',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: iconColor,
          bgcolor: '#F8FAFC',
          border: `1px solid ${BORDER_SUBTLE}`,
        }}
      >
        {renderSavedDeviceIcon(device, course)}
      </Box>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          noWrap
          title={displayName}
          sx={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.2, color: TEXT }}
        >
          {displayName}
        </Typography>
        <Typography
          noWrap
          sx={{
            fontSize: 11,
            lineHeight: 1.25,
            fontWeight: isRedSubtitle ? 600 : 400,
            color: subtitleColor,
          }}
        >
          {subtitle}
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
        <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: TEXT, whiteSpace: 'nowrap' }}>
          {live.speedKph} kph
        </Typography>
        <Box
          sx={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            bgcolor: dotColor,
            flexShrink: 0,
          }}
        />
      </Box>

      <IconButton
        size="small"
        aria-label={`Actions for ${displayName}`}
        onClick={handleOpenMenu}
        sx={{ p: '2px', color: TEXT_SECONDARY, flexShrink: 0 }}
      >
        <MoreVertIcon sx={{ fontSize: 16 }} />
      </IconButton>

      {!onActions && Boolean(menuAnchor) && (
        <Menu
          anchorEl={menuAnchor}
          open
          onClose={handleCloseMenu}
          onClick={(e) => e.stopPropagation()}
          transitionDuration={0}
        >
          {ROW_MENU.map(([label, key]) => (
            <MenuItem
              key={key}
              dense
              sx={{
                fontSize: 12.5,
                color: key === 'delete' ? ALERT_TEXT_COLOR : TEXT,
              }}
              onClick={() => {
                handleCloseMenu();
                onMenu?.(key, device);
              }}
            >
              {label}
            </MenuItem>
          ))}
        </Menu>
      )}
    </Box>
  );
};

export default memo(DeviceRow);
