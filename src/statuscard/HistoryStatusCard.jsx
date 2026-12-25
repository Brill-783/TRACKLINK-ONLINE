import React, { useState, useMemo, useEffect, useLayoutEffect, useRef, memo } from 'react';
import { useSelector, shallowEqual } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { Typography, IconButton, Tooltip } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import NavigationIcon from '@mui/icons-material/Navigation';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import SpeedIcon from '@mui/icons-material/Speed';
import StraightenIcon from '@mui/icons-material/Straighten';
import SatelliteAltIcon from '@mui/icons-material/SatelliteAlt';
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { resolveAddress } from '../map/EventMapPopup';

const EMPTY_OBJ = Object.freeze({});
const EMPTY_ARR = Object.freeze([]);

const FONT_FAMILY =
  'var(--tl-font-sans, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif)';
const TITLE_SIZE = '13.5px';
const LABEL_SIZE = '12.5px';
const VALUE_SIZE = '12.5px';
const TITLE_WEIGHT = 600;
const LABEL_WEIGHT = 600;
const VALUE_WEIGHT = 'var(--tl-fw-value, 400)';

const COUNTRY_CODE_MAP = {
  ZM: 'Zambia',
  ZW: 'Zimbabwe',
  ZA: 'South Africa',
  BW: 'Botswana',
  NA: 'Namibia',
  MZ: 'Mozambique',
  MW: 'Malawi',
  TZ: 'Tanzania',
  CD: 'DR Congo',
  AO: 'Angola',
  KE: 'Kenya',
  UG: 'Uganda',
  RW: 'Rwanda',
};

const SAT_KEYS = [
  'sat',
  'satellites',
  'satUsed',
  'satellitesUsed',
  'satVisible',
  'gpsSatellites',
  'gpsSat',
  'gps',
];

const useGoogleAddressStatus = (lat, lng) => {
  const key =
    Number.isFinite(lat) && Number.isFinite(lng)
      ? `${lat.toFixed(4)},${lng.toFixed(4)}`
      : null;
  const [state, setState] = useState({ key: null, address: '', loading: false });

  useEffect(() => {
    if (!key) {
      setState({ key: null, address: '', loading: false });
      return undefined;
    }
    let active = true;
    const [la, lo] = key.split(',').map(Number);
    setState({ key, address: '', loading: true });
    resolveAddress(la, lo).then((address) => {
      if (active) setState({ key, address: address || '', loading: false });
    });
    return () => {
      active = false;
    };
  }, [key]);

  // Never show the address of a previous point.
  return state.key === key ? state : { address: '', loading: Boolean(key) };
};

const isValidHexColor = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return (
    /^#[0-9a-fA-F]{3}$/.test(trimmed) ||
    /^#[0-9a-fA-F]{6}$/.test(trimmed) ||
    /^#[0-9a-fA-F]{8}$/.test(trimmed)
  );
};

const pickColor = (value, fallback) =>
  isValidHexColor(value) ? value.trim() : fallback;

export const useServerTheme = () => {
  const server = useSelector((state) => state.session?.server, shallowEqual) ?? EMPTY_OBJ;

  return useMemo(() => {
    const attributes = server.attributes ?? EMPTY_OBJ;

    const primary = pickColor(
      attributes.colorPrimary || attributes.color || attributes.primaryColor,
      'var(--tl-btn-accent, #26aeb5)'
    );

    const button = pickColor(
      attributes.buttonColor || attributes.button || attributes.buttonPrimaryColor,
      primary
    );

    const sidebar = pickColor(attributes.sidebarColor, 'var(--tl-sidebar, #ffffff)');
    const header = pickColor(attributes.headerColor, sidebar);
    const surface = pickColor(
      attributes.surfaceColor || attributes.cardColor || attributes.backgroundColor,
      'var(--tl-surface, #ffffff)'
    );
    const surfaceSoft = pickColor(
      attributes.surfaceSoftColor ||
        attributes.pageBackground ||
        attributes.backgroundColorSecondary,
      'var(--tl-surface-soft, #f8fafc)'
    );
    const border = pickColor(attributes.borderColor, 'var(--tl-border, #d1d5db)');
    const text = pickColor(attributes.textColor, 'var(--tl-text, #272D3B)');
    const textSecondary = pickColor(
      attributes.textSecondaryColor,
      'var(--tl-text-secondary, #6B7788)'
    );
    const textMuted = pickColor(
      attributes.textMutedColor,
      'var(--tl-text-muted, #AAB3C0)'
    );

    return {
      primary,
      button,
      sidebar,
      header,
      surface,
      surfaceSoft,
      border,
      text,
      textSecondary,
      textMuted,
    };
  }, [server]);
};

const toCoordNumber = (value) => {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    typeof value === 'boolean'
  ) {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const safeParseTimestamp = (value) => {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
};

const isPointMoving = (p) => {
  const motion = p?.attributes?.motion;
  if (motion === true || String(motion).toLowerCase() === 'true') return true;
  if (motion === false || String(motion).toLowerCase() === 'false') return false;
  const knots = Number(p?.speed ?? 0);
  return Number.isFinite(knots) && knots > 1;
};

const formatTimestamp = (timeStrOrMs) => {
  const timestamp = safeParseTimestamp(timeStrOrMs);
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '-';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const formatDuration = (durationMs) => {
  if (!durationMs || durationMs <= 0) return '0s';
  const totalSeconds = Math.floor(durationMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
};

const courseToDirection = (course) => {
  const deg = Number(course);
  if (
    course === undefined ||
    course === null ||
    course === '' ||
    !Number.isFinite(deg)
  ) {
    return '-';
  }
  const dirs = [
    'North',
    'North-East',
    'East',
    'South-East',
    'South',
    'South-West',
    'West',
    'North-West',
  ];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
};

const pickNumber = (attrs, keys) => {
  if (!attrs) return null;
  for (let i = 0; i < keys.length; i += 1) {
    const raw = attrs[keys[i]];
    if (raw === undefined || raw === null || raw === '') continue;
    const num = Number(raw);
    if (Number.isFinite(num)) return num;
  }
  return null;
};

const readSatellites = (attrs) => {
  const n = pickNumber(attrs, SAT_KEYS);
  return n === null ? '-' : String(Math.round(n));
};

const useStyles = makeStyles()(() => ({
  root: {
    position: 'absolute',
    left: 'calc(var(--tl-panel-offset, 12px) + env(safe-area-inset-left, 0px))',
    right: 'calc(10px + env(safe-area-inset-right, 0px))',
    bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
    zIndex: 12,
    pointerEvents: 'none',
    '@media (max-width: 599.95px)': {
      left: 'calc(10px + env(safe-area-inset-left, 0px))',
      right: 'calc(10px + env(safe-area-inset-right, 0px))',
    },
    fontFamily: FONT_FAMILY,
    '&, & *': {
      boxSizing: 'border-box',
      fontFamily: `${FONT_FAMILY} !important`,
    },
  },
  rootCollapsed: {
    left: 'auto',
    right: 'calc(10px + env(safe-area-inset-right, 0px))',
    '@media (max-width: 599.95px)': { left: 'auto' },
  },
  fab: {
    pointerEvents: 'auto',
    width: '34px',
    height: '34px',
    borderRadius: '9px',
    backgroundColor: 'var(--tl-surface, #ffffff)',
    border: '1px solid #E6EAEF',
    boxShadow: '0 4px 14px rgba(15, 23, 42, 0.18)',
    color: 'var(--tl-btn-accent, #26aeb5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    '&:hover': { borderColor: 'var(--tl-btn-accent, #26aeb5)' },
  },
  panel: {
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'stretch',
    width: '100%',
    height: 'clamp(172px, 22dvh, 198px)',
    backgroundColor: '#FFFFFF',
    border: '1px solid #E3E8EE',
    borderRadius: '12px',
    boxShadow: '0 10px 28px -8px rgba(15, 23, 42, 0.22)',
    padding: '6px',
    gap: '8px',
  },
  cardsArea: {
    display: 'flex',
    flexWrap: 'nowrap',
    alignItems: 'stretch',
    overflowX: 'auto',
    overflowY: 'hidden',
    gap: '8px',
    flex: '1 1 0%',
    minWidth: 0,
    height: '100%',
    padding: '0 0 1px',
    pointerEvents: 'none',
    scrollbarWidth: 'thin',
    '&::-webkit-scrollbar': { height: '4px' },
    '&::-webkit-scrollbar-thumb': {
      backgroundColor: 'var(--tl-text-muted, #AAB3C0)',
      borderRadius: '4px',
    },
  },
  card: {
    flex: '0 0 auto',
    width: '290px',
    minWidth: '290px',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: 'var(--tl-surface, #ffffff)',
    border: '1px solid #E2E6EC',
    borderRadius: '10px',
    padding: '0 11px 2px',
    overflow: 'hidden',
    pointerEvents: 'auto',
    boxShadow: 'none',
    '@media (max-width: 599.95px)': { width: '88%', minWidth: '88%' },
  },
  identityCard: {
    width: '320px',
    minWidth: '320px',
  },
  locationCard: {
    width: '480px',
    minWidth: '480px',
  },
  skeletonBone: {
    borderRadius: '6px', flexShrink: 0,
    background: 'linear-gradient(90deg, #F1F4F5 25%, #F8FAFA 50%, #F1F4F5 75%)',
    backgroundSize: '200% 100%',
    animation: '$tlHistoryShimmer 1.3s ease-in-out infinite',
    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
  },
  '@keyframes tlHistoryShimmer': {
    '0%': { backgroundPosition: '200% 0' },
    '100%': { backgroundPosition: '-200% 0' },
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    height: '34px',
    minHeight: '34px',
    borderBottom: '1px solid #ECEFF3',
    fontSize: `${TITLE_SIZE} !important`,
    fontWeight: `${TITLE_WEIGHT} !important`,
    color: 'var(--tl-text, #272D3B)',
  },
  content: {
    flex: '1 1 auto',
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    width: '100%',
    minHeight: '25px',
    padding: '1px 0',
    gap: '6px',
    borderBottom: '1px solid #F1F3F6',
    fontSize: VALUE_SIZE,
    fontWeight: `${VALUE_WEIGHT} !important`,
    '&:last-child': { borderBottom: 'none' },
  },
  label: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    width: '92px',
    minWidth: '92px',
    flexShrink: 0,
    fontSize: LABEL_SIZE,
    fontWeight: `${LABEL_WEIGHT} !important`,
    color: 'var(--tl-text, #272D3B)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  value: {
    flex: '1 1 0%',
    minWidth: 0,
    fontSize: VALUE_SIZE,
    fontWeight: `${VALUE_WEIGHT} !important`,
    color: 'var(--tl-text, #272D3B)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  locGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: '16px',
    width: '100%',
  },
  locItem: {
    display: 'flex',
    alignItems: 'center',
    minHeight: '26px',
    gap: '6px',
    minWidth: 0,
    borderBottom: '1px solid #F1F3F6',
  },
  locLabel: {
    width: '66px',
    minWidth: '66px',
    flexShrink: 0,
    fontSize: LABEL_SIZE,
    fontWeight: `${LABEL_WEIGHT} !important`,
    color: 'var(--tl-text, #272D3B)',
  },
  dock: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems: 'center',
    width: '22px',
    flex: '0 0 22px',
  },
  dockBtn: {
    width: '22px',
    height: '22px',
    minWidth: '22px',
    padding: 0,
    border: '1px solid #E3E6EB',
    borderRadius: '6px',
    backgroundColor: 'var(--tl-surface, #ffffff)',
    color: 'var(--tl-text, #272D3B)',
    pointerEvents: 'auto',
    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.18)',
  },
  eyeBtn: {
    width: '18px',
    height: '15px',
    padding: 0,
    marginLeft: '4px',
    border: '1px solid #D1D5DB',
    borderRadius: '3px',
  },
}));

// Only one history card may be on screen. If the History page and MainPage both render one,
// the first to mount wins and the other stays hidden (never two stacked cards).
let activeHistoryCard = null;

const HistoryStatusCard = ({
  deviceId,
  position,
  positions = EMPTY_ARR,
  index = 0,
  expanded: expandedProp,
  onExpandedChange,
}) => {
  const { classes, cx } = useStyles();
  const { pathname } = useLocation();
  const isHistoryPage = pathname === '/history' || pathname.startsWith('/history/');
  const [internalExpanded, setInternalExpanded] = useState(true);
  const [rootEl, setRootEl] = useState(null);
  const instanceRef = useRef({});
  const [mayShow, setMayShow] = useState(false);
  const wantsToShow = Boolean(position) && isHistoryPage;

  useLayoutEffect(() => {
    if (!wantsToShow) return undefined;
    const me = instanceRef.current;
    if (!activeHistoryCard) {
      activeHistoryCard = me;
      setMayShow(true);
    }
    return () => {
      if (activeHistoryCard === me) activeHistoryCard = null;
      setMayShow(false);
    };
  }, [wantsToShow]);

  // Tell the map toolbars and the map scale how much room this card takes at the bottom,
  // so they stop above it (same contract as the live StatusCard).
  useLayoutEffect(() => {
    if (!rootEl) return undefined;
    const doc = document.documentElement;
    const announce = () => window.dispatchEvent(new Event('tracklink:statusbar-height'));
    const publish = () => {
      const host = rootEl.offsetParent;
      if (!host) return;
      const taken = `${Math.max(0, host.clientHeight - rootEl.offsetTop)}px`;
      doc.style.setProperty('--tl-card-h', taken);
      doc.style.setProperty('--tl-status-bar-h', taken);
      announce();
    };
    publish();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
    observer?.observe(rootEl);
    window.addEventListener('resize', publish);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', publish);
      doc.style.removeProperty('--tl-card-h');
      doc.style.removeProperty('--tl-status-bar-h');
      announce();
    };
  }, [rootEl]);
  const isExpanded =
    typeof expandedProp === 'boolean' ? expandedProp : internalExpanded;

  const device = useSelector((state) => {
    const items = state.devices?.items;
    if (!items) return undefined;
    if (Array.isArray(items)) {
      return items.find((d) => d && String(d.id) === String(deviceId));
    }
    return items[deviceId] ?? items[String(deviceId)];
  }, shallowEqual);

  const driversList = useSelector((state) => {
    const raw = state.drivers?.items ?? EMPTY_OBJ;
    return Array.isArray(raw) ? raw : Object.values(raw);
  }, shallowEqual);

  const attrs = useMemo(
    () => ({
      ...(device?.attributes || EMPTY_OBJ),
      ...(position?.attributes || EMPTY_OBJ),
    }),
    [device?.attributes, position?.attributes]
  );

  const lat = toCoordNumber(position?.latitude);
  const lng = toCoordNumber(position?.longitude);

  const { address: resolvedAddress, loading: addressLoading } = useGoogleAddressStatus(lat, lng);

  const speedKph = useMemo(() => {
    const raw = Number(position?.speed ?? 0);
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 1.852) : 0;
  }, [position?.speed]);

  const isMoving = isPointMoving(position);
  const statusColor = isMoving ? '#00B248' : '#1E88E5';
  const statusLabel = isMoving ? 'Moving' : 'Parked';

  const packetTime =
    position?.deviceTime ?? position?.fixTime ?? position?.serverTime;

  const segmentDurationMs = useMemo(() => {
    if (!Array.isArray(positions) || positions.length === 0 || !position) {
      return 0;
    }
    const curTs = safeParseTimestamp(packetTime);
    if (curTs === null) return 0;

    const posMoving = (p) => isPointMoving(p);

    let startIdx = index;
    while (startIdx > 0 && posMoving(positions[startIdx - 1]) === isMoving) {
      startIdx -= 1;
    }
    const prevPos = positions[startIdx - 1] || positions[startIdx];
    const startTs =
      safeParseTimestamp(
        prevPos?.deviceTime ?? prevPos?.fixTime ?? prevPos?.serverTime
      ) ?? curTs;

    return Math.max(0, curTs - startTs);
  }, [positions, position, packetTime, index, isMoving]);

  const driverName = useMemo(() => {
    const tag = attrs.driverUniqueId || attrs.card || attrs.rfid;
    const assignedId = device?.attributes?.driverId || attrs.driverId;
    if (assignedId) {
      const found = driversList.find((d) => String(d?.id) === String(assignedId));
      if (found?.name) return found.name;
    }
    if (tag) {
      const found = driversList.find(
        (d) =>
          String(d?.uniqueId) === String(tag) ||
          String(d?.attributes?.rfid) === String(tag)
      );
      if (found?.name) return found.name;
      return String(tag);
    }
    return '-';
  }, [attrs, device?.attributes?.driverId, driversList]);

  const totalDistanceKm = useMemo(() => {
    const meters = Number(
      attrs.totalDistance ?? attrs.distance ?? attrs.odometer
    );
    if (!Number.isFinite(meters) || meters < 0) return '- Km';
    return `${(meters / 1000).toFixed(2)} Km`;
  }, [attrs]);

  const locationInfo = useMemo(() => {
    const hasFix = lat !== null && lng !== null;
    const coordsText = hasFix ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : '-';
    const rawAddr =
      typeof position?.address === 'string' ? position.address.trim() : '';
    const addressText =
      resolvedAddress ||
      rawAddr ||
      (hasFix ? 'Locating location…' : '-');
    const parseSource =
      resolvedAddress ||
      rawAddr ||
      (addressText !== '-' && addressText !== 'Locating location…' && addressText !== coordsText
        ? addressText
        : '');
    const parts = parseSource
      ? parseSource
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean)
      : EMPTY_ARR;

    const rawCountry = String(
      attrs.country ||
        attrs.countryName ||
        (parts.length > 0 ? parts[parts.length - 1] : '')
    ).trim();
    const country =
      COUNTRY_CODE_MAP[rawCountry.toUpperCase()] || rawCountry || '-';

    const province =
      String(
        attrs.province ||
          attrs.state ||
          attrs.region ||
          (parts.length > 2 ? parts[parts.length - 2] : '')
      ).trim() || '-';

    const city =
      String(
        attrs.city ||
          attrs.town ||
          attrs.village ||
          (parts.length >= 3 ? parts[parts.length - 3] : parts[0] || '')
      ).trim() || '-';

    const road =
      String(
        attrs.road || attrs.street || (parts.length > 0 ? parts[0] : '')
      ).trim() || '-';

    const county = String(attrs.county || attrs.district || '').trim() || '-';

    return {
      address: addressText,
      city,
      country,
      road,
      province,
      coords: coordsText,
      direction: courseToDirection(position?.course),
      county,
    };
  }, [resolvedAddress, addressLoading, position?.address, position?.course, attrs, lat, lng]);

  const handleToggle = () => {
    const next = !isExpanded;
    setInternalExpanded(next);
    if (onExpandedChange) onExpandedChange(next);
  };

  const handleOpenMaps = () => {
    if (lat === null || lng === null) return;
    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  if (!isHistoryPage || !mayShow) return null;
  if (!position && isExpanded) {
    return (
      <div ref={setRootEl} className={classes.root} role="status" aria-busy="true" aria-label="Loading history">
        <div className={classes.panel}><div className={classes.cardsArea}>
          {[classes.identityCard, '', classes.locationCard].map((cardClass, i) => (
            <div key={i} className={cx(classes.card, cardClass)}>
              <div className={classes.titleRow}>
                <div className={classes.skeletonBone} style={{ width: 16, height: 16, borderRadius: 8 }} />
                <div className={classes.skeletonBone} style={{ width: '42%', height: 11 }} />
              </div>
              <div className={classes.content} style={{ gap: 9, paddingTop: 10 }}>
                {[72, 58, 80, 64, 52].map((w, j) => (
                  <div key={j} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <div className={classes.skeletonBone} style={{ width: 78, height: 10 }} />
                    <div className={classes.skeletonBone} style={{ width: `${w - 28}%`, height: 10 }} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div></div>
      </div>
    );
  }
  if (!position) return null;

  if (!isExpanded) {
    return (
      <div ref={setRootEl} className={cx(classes.root, classes.rootCollapsed)}>
        <Tooltip arrow placement="top" title="Expand history card">
          <button
            type="button"
            className={classes.fab}
            onClick={handleToggle}
            aria-label="Expand history card"
          >
            <DashboardOutlinedIcon sx={{ fontSize: 22 }} />
          </button>
        </Tooltip>
      </div>
    );
  }

  return (
    <div ref={setRootEl} className={classes.root}>
      <div className={classes.panel}>
        <div className={classes.cardsArea}>
          <div className={cx(classes.card, classes.identityCard)}>
            <div className={classes.titleRow}>
              <NavigationIcon
                sx={{
                  fontSize: '15px',
                  transform: 'rotate(25deg)',
                  flexShrink: 0,
                  color: statusColor,
                }}
              />
              <Typography
                component="span"
                noWrap
                sx={{
                  fontSize: '13.5px !important',
                  fontWeight: '600 !important',
                  lineHeight: 1.2,
                  flex: 1,
                }}
              >
                {device?.name || `Device #${deviceId}`}
              </Typography>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: statusColor,
                  flexShrink: 0,
                }}
              />
            </div>
            <div className={classes.content}>
              <div className={classes.row}>
                <span className={classes.label}>Address</span>
                <span className={classes.value} title={locationInfo.address}>
                  {locationInfo.address}
                  {lat !== null && lng !== null && (
                    <Tooltip arrow placement="top" title="View in Google Maps">
                      <IconButton
                        aria-label="View in Google Maps"
                        className={classes.eyeBtn}
                        onClick={handleOpenMaps}
                        size="small"
                      >
                        <VisibilityOutlinedIcon sx={{ fontSize: '11px' }} />
                      </IconButton>
                    </Tooltip>
                  )}
                </span>
              </div>
              <div className={classes.row}>
                <span className={classes.label}>Time</span>
                <span className={classes.value}>
                  {formatTimestamp(packetTime)}
                </span>
              </div>
              <div className={classes.row}>
                <span className={classes.label}>
                  {isMoving ? 'Drive time' : 'Stop time'}
                </span>
                <span className={classes.value}>
                  {formatDuration(segmentDurationMs)}
                </span>
              </div>
              <div className={classes.row}>
                <span className={classes.label}>Driver</span>
                <span className={classes.value} title={driverName}>
                  {driverName}
                </span>
              </div>
            </div>
          </div>

          <div className={classes.card}>
            <div className={classes.titleRow}>
              <SpeedIcon sx={{ color: '#EF4444', fontSize: '16px' }} />
              <span>Sensors</span>
            </div>
            <div className={classes.content}>
              <div className={classes.row}>
                <span className={classes.label}>Speed</span>
                <span className={classes.value}>{speedKph} km/h</span>
              </div>
              <div className={classes.row}>
                <span className={classes.label}>
                  <StraightenIcon sx={{ fontSize: '14px' }} />
                  Distance
                </span>
                <span className={classes.value}>{totalDistanceKm}</span>
              </div>
              <div className={classes.row}>
                <span className={classes.label}>
                  <SatelliteAltIcon sx={{ fontSize: '14px' }} />
                  Satellites
                </span>
                <span className={classes.value}>{readSatellites(attrs)}</span>
              </div>
              <div className={classes.row}>
                <span className={classes.label}>
                  <RadioButtonCheckedIcon sx={{ fontSize: '14px' }} />
                  Status
                </span>
                <span className={classes.value} style={{ color: statusColor }}>
                  {statusLabel}
                </span>
              </div>
            </div>
          </div>

          <div className={cx(classes.card, classes.locationCard)}>
            <div className={classes.titleRow}>
              <PlaceOutlinedIcon sx={{ color: '#EF4444', fontSize: '16px' }} />
              <span>Location</span>
            </div>
            <div className={classes.content}>
              <div className={classes.locGrid}>
                <div className={classes.locItem}>
                  <span className={classes.locLabel}>Address</span>
                  <span className={classes.value} title={locationInfo.address}>
                    {locationInfo.address}
                  </span>
                </div>
                <div className={classes.locItem}>
                  <span className={classes.locLabel}>City</span>
                  <span className={classes.value} title={locationInfo.city}>
                    {locationInfo.city}
                  </span>
                </div>
                <div className={classes.locItem}>
                  <span className={classes.locLabel}>Country</span>
                  <span className={classes.value} title={locationInfo.country}>
                    {locationInfo.country}
                  </span>
                </div>
                <div className={classes.locItem}>
                  <span className={classes.locLabel}>Road</span>
                  <span className={classes.value} title={locationInfo.road}>
                    {locationInfo.road}
                  </span>
                </div>
                <div className={classes.locItem}>
                  <span className={classes.locLabel}>State</span>
                  <span className={classes.value} title={locationInfo.province}>
                    {locationInfo.province}
                  </span>
                </div>
                <div className={classes.locItem}>
                  <span className={classes.locLabel}>Coords</span>
                  <span className={classes.value} title={locationInfo.coords}>
                    {locationInfo.coords}
                  </span>
                </div>
                <div className={classes.locItem}>
                  <span className={classes.locLabel}>Direction</span>
                  <span className={classes.value} title={locationInfo.direction}>
                    {locationInfo.direction}
                  </span>
                </div>
                <div className={classes.locItem}>
                  <span className={classes.locLabel}>County</span>
                  <span className={classes.value} title={locationInfo.county}>
                    {locationInfo.county}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className={classes.card}>
            <div className={classes.titleRow}>
              <PersonOutlinedIcon sx={{ color: '#EF4444', fontSize: '16px' }} />
              <span>Driver</span>
            </div>
            <div className={classes.content}>
              <div className={classes.row}>
                <span className={classes.label}>Name</span>
                <span className={classes.value} title={driverName}>
                  {driverName}
                </span>
              </div>
              <div className={classes.row}>
                <span className={classes.label}>RFID</span>
                <span className={classes.value}>
                  {attrs.rfid || attrs.driverUniqueId || attrs.card || '-'}
                </span>
              </div>
              <div className={classes.row}>
                <span className={classes.label}>Course</span>
                <span className={classes.value}>
                  {position?.course != null && position?.course !== ''
                    ? `${Math.round(Number(position.course))}°`
                    : '-'}
                </span>
              </div>
              <div className={classes.row}>
                <span className={classes.label}>Ignition</span>
                <span className={classes.value}>
                  {attrs.ignition === true || attrs.ignition === 'true'
                    ? 'ON'
                    : attrs.ignition === false || attrs.ignition === 'false'
                      ? 'OFF'
                      : '-'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className={classes.dock}>
          <Tooltip arrow placement="left" title="Collapse history card">
            <IconButton
              aria-label="Collapse history card"
              className={classes.dockBtn}
              onClick={handleToggle}
              size="small"
            >
              <ExpandMoreIcon sx={{ fontSize: '15px' }} />
            </IconButton>
          </Tooltip>
        </div>
      </div>
    </div>
  );
};

export default memo(HistoryStatusCard);