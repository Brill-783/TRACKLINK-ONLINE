
import React, { useCallback, useMemo, memo } from 'react';
import {
  Box,
  Divider,
  List,
  ListItemButton,
  Tooltip,
} from '@mui/material';

import HomeIcon from '@mui/icons-material/HomeRounded';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import NearMeIcon from '@mui/icons-material/NearMe';
import NotificationsIcon from '@mui/icons-material/Notifications';
import HistoryIcon from '@mui/icons-material/History';
import FenceIcon from '@mui/icons-material/Fence';
import BarChartIcon from '@mui/icons-material/BarChart';
import FolderIcon from '@mui/icons-material/Folder';
import BadgeIcon from '@mui/icons-material/Badge';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import HandymanIcon from '@mui/icons-material/Handyman';
import CampaignIcon from '@mui/icons-material/Campaign';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import LanguageIcon from '@mui/icons-material/Language';
import SendIcon from '@mui/icons-material/Send';
import DnsIcon from '@mui/icons-material/Dns';
import RouterIcon from '@mui/icons-material/Router';
import StorageIcon from '@mui/icons-material/Storage';

import { useLocation } from 'react-router-dom';
import { useLocalization } from '../languages';

import {
  buildNavigationRoutes,
  isPathActive,
} from './navigationRoutes';

import {
  useDeviceCounts,
  useClientCount,
} from './useNavigationData';

import {
  FONT,
  FONT_SIZE,
  TEXT,
  ICON_COLOR,
  TEAL,
  DIVIDER,
  DIVIDER_SOFT,
  BADGE_BORDER,
  HOVER_BG,
  ACTIVE_BG,
  ACTIVE_SHADOW,
  ROW_HEIGHT,
  ROW_GAP,
  ICON_COLUMN,
  FOCUS_RING,
  TOOLTIP_SLOT_PROPS,
} from './navigationStyles';

const ICONS = {
  home: HomeIcon,
  clients: PeopleAltIcon,
  objects: NearMeIcon,
  alerts: NotificationsIcon,
  history: HistoryIcon,
  geofences: FenceIcon,
  reports: BarChartIcon,
  groups: FolderIcon,
  drivers: BadgeIcon,
  cameras: CameraAltIcon,
  maintenance: HandymanIcon,
  notifications: CampaignIcon,
  logs: DescriptionOutlinedIcon,
  commands: SendIcon,
  ports: DnsIcon,
  channels: RouterIcon,
  server: StorageIcon,
  language: LanguageIcon,
};

const formatCount = (n) => {
  if (n === null || n === undefined) return null;
  if (n >= 100000) return `${Math.round(n / 1000)}k`;
  if (n >= 10000) {
    return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(n);
};

const SingleBadge = ({ value }) => (
  <Box
    component="span"
    sx={{
      minWidth: 26,
      textAlign: 'center',
      px: 0.75,
      py: '1px',
      borderRadius: '6px',
      fontFamily: FONT,
      fontSize: '11.5px',
      fontWeight: 600,
      lineHeight: 1.45,
      bgcolor: '#EEF9FA',
      border: `1px solid ${BADGE_BORDER}`,
      color: TEXT,
      fontVariantNumeric: 'tabular-nums',
    }}
  >
    {value}
  </Box>
);

const SplitBadge = ({ total, online }) => (
  <Box
    component="span"
    sx={{
      display: 'inline-flex',
      overflow: 'hidden',
      borderRadius: '6px',
      border: '1px solid',
      borderColor: BADGE_BORDER,
      bgcolor: '#FFFFFF',
      fontFamily: FONT,
      fontSize: '11.5px',
      fontWeight: 600,
      lineHeight: 1.45,
      fontVariantNumeric: 'tabular-nums',
    }}
  >
    <Box component="span" sx={{ px: 0.75, color: TEXT }}>
      {total}
    </Box>

    <Box
      component="span"
      sx={{
        px: 0.75,
        color: TEAL,
        borderLeft: `1px solid ${BADGE_BORDER}`,
      }}
    >
      {online}
    </Box>
  </Box>
);

const NavItem = memo(({
  item,
  title,
  active,
  collapsed,
  onNavigate,
  total = null,
  online = null,
  clients = null,
}) => {
  const IconComponent = ICONS[item.icon] || NearMeIcon;

  const showObjectsBadge =
    item.key === 'Objects' && total !== null;

  const showClientsBadge =
    item.key === 'admin' && clients !== null;

  let tooltip = '';

  if (collapsed) {
    tooltip = title;

    if (showObjectsBadge) {
      tooltip += ` · ${total} total, ${online} online`;
    }

    if (showClientsBadge) {
      tooltip += ` · ${clients}`;
    }
  }

  // One click handler handles mouse, touch and keyboard activation.
  const handleClick = useCallback(() => {
    if (typeof onNavigate === 'function' && item.path) {
      onNavigate(item.path);
    }
  }, [onNavigate, item.path]);

  const button = (
    <ListItemButton
      component="button"
      type="button"
      onClick={handleClick}
      aria-label={title}
      aria-current={active ? 'page' : undefined}
      selected={active}
      disableRipple
      sx={{
        width: '100%',
        height: ROW_HEIGHT,
        minHeight: 0,
        mb: ROW_GAP,
        p: 0,
        pl: 0,
        pr: collapsed ? 0 : 1,
        justifyContent: collapsed ? 'center' : 'flex-start',
        borderRadius: '8px',
        overflow: 'hidden',
        color: active ? '#FFFFFF' : TEXT,
        background: active ? ACTIVE_BG : 'transparent',
        boxShadow: active ? ACTIVE_SHADOW : 'none',
        transition: 'none',

        '&:hover': {
          background: active ? ACTIVE_BG : HOVER_BG,
        },

        '&.Mui-focusVisible': FOCUS_RING,

        '&.Mui-selected': {
          background: ACTIVE_BG,
          color: '#FFFFFF',
        },

        '&.Mui-selected:hover': {
          background: ACTIVE_BG,
        },
      }}
    >
      <Box
        sx={{
          width: collapsed ? '100%' : ICON_COLUMN,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: active ? '#FFFFFF' : ICON_COLOR,
        }}
      >
        <IconComponent sx={{ fontSize: 20 }} />
      </Box>

      {!collapsed && (
        <>
          <Box
            component="span"
            sx={{
              flex: 1,
              minWidth: 0,
              ml: 0.25,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              fontFamily: FONT,
              fontSize: FONT_SIZE,
              fontWeight: 600,
            }}
          >
            {title}
          </Box>

          {showObjectsBadge && (
            <SplitBadge
              total={formatCount(total)}
              online={formatCount(online)}
            />
          )}

          {showClientsBadge && (
            <SingleBadge value={formatCount(clients)} />
          )}
        </>
      )}
    </ListItemButton>
  );

  if (!collapsed) return button;

  return (
    <Tooltip
      title={tooltip}
      placement="right"
      arrow
      enterDelay={150}
      slotProps={TOOLTIP_SLOT_PROPS}
    >
      {button}
    </Tooltip>
  );
});

NavItem.displayName = 'NavItem';

const NavigationMenu = ({
  collapsed = false,
  isAdmin = false,
  clientId = null,
  clientCount = null,
  onNavigate,
}) => {
  const { pathname } = useLocation();
  const { t } = useLocalization();

  const devices = useDeviceCounts();

  const clients = useClientCount({
    enabled: isAdmin,
    override: clientCount,
    selfId: clientId,
  });

  const items = useMemo(
    () => buildNavigationRoutes({ isAdmin }),
    [isAdmin],
  );

  const rowPx = collapsed ? '4px' : 1.25;

  return (
    <List
      component="nav"
      aria-label="Main navigation"
      disablePadding
      sx={{ py: 1 }}
    >
      {items.map((item) => {
        if (item.divider) {
          return (
            <Divider
              key={item.key}
              sx={{
                my: item.inset ? '8px' : '10px',
                mx: item.inset
                  ? (collapsed ? 1.25 : 2)
                  : 0,
                borderColor: item.inset
                  ? DIVIDER_SOFT
                  : DIVIDER,
              }}
            />
          );
        }

        const isObjects = item.key === 'Objects';

        const title = item.labelKey
          ? t(item.labelKey, item.title)
          : item.title;

        return (
          <Box key={item.key} sx={{ px: rowPx }}>
            <NavItem
              item={item}
              title={title}
              active={isPathActive(item, pathname)}
              collapsed={collapsed}
              onNavigate={onNavigate}
              total={isObjects ? devices?.total ?? null : null}
              online={isObjects ? devices?.online ?? null : null}
              clients={
                item.key === 'admin' ? clients : null
              }
            />
          </Box>
        );
      })}
    </List>
  );
};

export default memo(NavigationMenu);
