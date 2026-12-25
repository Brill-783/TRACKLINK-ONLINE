import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  IconButton,
  Tooltip,
  Badge,
  SvgIcon,
  Popover,
  RadioGroup,
  FormControlLabel,
  Radio,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { keyframes } from 'tss-react';

import MapIcon from '@mui/icons-material/Map';
import ZoomOutMapIcon from '@mui/icons-material/ZoomOutMap';
import StraightenIcon from '@mui/icons-material/Straighten';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import BubbleChartIcon from '@mui/icons-material/BubbleChart';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import NearMeIcon from '@mui/icons-material/NearMe';
import RouteIcon from '@mui/icons-material/Route';
import TrafficIcon from '@mui/icons-material/Traffic';
import NotificationsIcon from '@mui/icons-material/Notifications';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import CloseIcon from '@mui/icons-material/Close';

import { useMap } from '../MapView';
import { MAP_TYPES, MIN_ZOOM, MAX_ZOOM } from '../mapStyle';
import theme, { BRAND } from '../../brand';

const PRIMARY = BRAND?.primary || theme?.palette?.primary?.main || '#20AAB2';
const PRIMARY_DARK = BRAND?.primaryDark || theme?.palette?.primary?.dark || '#178E97';
const SURFACE = BRAND?.surface || theme?.palette?.background?.paper || '#ffffff';
const INK = BRAND?.ink || theme?.palette?.text?.primary || '#30313d';
const BORDER = BRAND?.border || '#dde3e8';
const ERROR_MAIN = theme?.palette?.error?.main || '#DF1B41';
const FONT = theme?.typography?.fontFamily || 'var(--tl-font-sans, Inter, Arial, sans-serif)';
const PEGMAN_ORANGE = '#f97316';
const PEGMAN_ORANGE_DARK = '#ea580c';

const TB = 'var(--tl-tb, 32px)';
const TB_MAX = 32;
const TB_SMALL = 36;
const TB_MIN = 26;
// One column: 15 buttons in 5 groups. Two columns: the tallest column has 9.
const BUTTONS_ONE_COLUMN = 15;
const GROUP_GAPS = 4;
const BUTTONS_TWO_COLUMNS = 9;
const SMALL_QUERY = '(max-width: 899.95px)';
const ICON = `calc(${TB} * 0.56)`;
const EDGE = 8;
const GAP = 8;
const DRAG_THRESHOLD_PX = 6;

const PegmanIcon = (props) => (
  <SvgIcon {...props} viewBox="0 0 24 24">
    <circle cx="12" cy="4.6" r="2.7" />
    <path d="M12 8.4c-2.9 0-4.6 1.6-4.6 3.9v3l1.7.6V21h2.3v-4.2h1.2V21h2.3v-5.1l1.7-.6v-3C16.6 10 14.9 8.4 12 8.4z" />
  </SvgIcon>
);

const ObjectNameIcon = (props) => (
  <SvgIcon {...props} viewBox="0 0 24 24">
    <path d="M9.5 6 3 12l6.5 6v-3.5h2.5v-5H9.5V6z" />
    <rect x="13.5" y="7" width="8" height="2.4" rx="1.2" />
    <rect x="13.5" y="10.8" width="8" height="2.4" rx="1.2" />
    <rect x="13.5" y="14.6" width="8" height="2.4" rx="1.2" />
  </SvgIcon>
);

const TailArrowDotsIcon = (props) => (
  <SvgIcon {...props} viewBox="0 0 24 24">
    <circle cx="4" cy="19" r="1.6" />
    <circle cx="7.6" cy="15.4" r="1.9" />
    <circle cx="11.4" cy="11.6" r="2.2" />
    <path d="M13.5 4.8 21 3l-1.8 7.5-2.3-2.3-3 3-1.5-1.5 3-3-1.6-1.9z" />
  </SvgIcon>
);

const bellRing = keyframes`
  0%, 60%, 100% { transform: rotate(0deg); }
  10% { transform: rotate(15deg); }
  20% { transform: rotate(-13deg); }
  30% { transform: rotate(9deg); }
  40% { transform: rotate(-7deg); }
  50% { transform: rotate(4deg); }
`;

const useStyles = makeStyles()(() => ({
  toolbarContainer: {
    position: 'absolute',
    top: `calc(${EDGE}px + env(safe-area-inset-top, 0px))`,
    right: `calc(${EDGE}px + env(safe-area-inset-right, 0px))`,
    bottom: `calc(var(--tl-status-bar-h, 0px) + ${EDGE}px + env(safe-area-inset-bottom, 0px))`,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    gap: GAP,
    boxSizing: 'border-box',
    fontFamily: FONT,
    pointerEvents: 'none',
    zIndex: 1200,
  },

  topStack: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: GAP,
    pointerEvents: 'auto',
    flexShrink: 0,
  },

  // Auto margins keep the tools centred between the top buttons and the status card.
  body: {
    display: 'flex',
    flexDirection: 'row-reverse',
    alignItems: 'stretch',
    gap: GAP,
    minHeight: 0,
    margin: 'auto 0',
  },

  column: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: GAP,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': { display: 'none' },
    '& > *': { pointerEvents: 'auto' },
  },

  group: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    width: TB,
    backgroundColor: SURFACE,
    borderRadius: 10,
    overflow: 'hidden',
    boxShadow: '0 1px 6px rgba(16, 24, 40, 0.22)',
    flexShrink: 0,
  },

  tool: {
    '&&': {
      width: TB,
      height: TB,
      minWidth: TB,
      minHeight: TB,
      maxWidth: TB,
      maxHeight: TB,
      padding: 0,
      borderRadius: 0,
      backgroundColor: SURFACE,
      color: INK,
      border: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
      flexShrink: 0,
      touchAction: 'manipulation',
      WebkitTapHighlightColor: 'transparent',
      transition: 'background-color 0.15s ease, color 0.15s ease',

      '&:hover': {
        backgroundColor: '#f1f5f7',
      },

      '&:focus-visible': {
        outline: `2px solid ${PRIMARY}`,
        outlineOffset: -2,
      },

      '& svg': {
        width: ICON,
        height: ICON,
        fontSize: ICON,
      },

      '&.Mui-disabled': {
        opacity: 0.4,
      },
    },
  },

  divider: {
    '&&': {
      borderTop: `1px solid ${BORDER}`,
    },
  },

  toolActive: {
    '&&': {
      backgroundColor: PRIMARY,
      color: '#ffffff',
      '&:hover': {
        backgroundColor: PRIMARY_DARK,
      },
    },
  },

  pegmanTool: {
    '&&': {
      color: PEGMAN_ORANGE,
      cursor: 'grab',
      touchAction: 'none',
      userSelect: 'none',
      WebkitUserSelect: 'none',
      '&:active': {
        cursor: 'grabbing',
      },
    },
  },

  pegmanActive: {
    '&&': {
      backgroundColor: PEGMAN_ORANGE,
      color: '#ffffff',
      touchAction: 'none',
      userSelect: 'none',
      WebkitUserSelect: 'none',
      '&:hover': {
        backgroundColor: PEGMAN_ORANGE_DARK,
      },
    },
  },

  pegmanGhost: {
    position: 'fixed',
    left: 0,
    top: 0,
    zIndex: 2600,
    pointerEvents: 'none',
    color: PEGMAN_ORANGE,
    filter: 'drop-shadow(0 6px 8px rgba(15, 23, 42, 0.4))',
    willChange: 'transform',
    '& svg': {
      width: 40,
      height: 40,
      display: 'block',
    },
  },

  toolAlert: {
    '&&': {
      color: ERROR_MAIN,
      '& svg': {
        transformOrigin: 'top center',
        animation: `${bellRing} 2.4s ease-in-out infinite`,
      },
    },
  },

  badge: {
    '& .MuiBadge-badge': {
      fontFamily: FONT,
      fontSize: 9,
      fontWeight: 700,
      height: 14,
      minWidth: 14,
      padding: '0 2px',
    },
  },

  rulerBox: {
    position: 'absolute',
    top: `calc(${EDGE}px + env(safe-area-inset-top, 0px))`,
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 1250,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 12px',
    borderRadius: 9,
    backgroundColor: SURFACE,
    border: `1px solid ${BORDER}`,
    boxShadow: '0 4px 14px rgba(16, 24, 40, 0.16)',
    fontFamily: FONT,
    fontSize: 13,
    color: INK,
    pointerEvents: 'auto',
    maxWidth: `max(150px, calc(100% - 2 * (3 * ${TB} + ${EDGE * 2 + 16}px)))`,
    boxSizing: 'border-box',
    whiteSpace: 'nowrap',
  },

  rulerValue: {
    fontWeight: 700,
    color: PRIMARY_DARK,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },

  rulerClearBtn: {
    '&&': {
      width: 22,
      height: 22,
      minWidth: 22,
      minHeight: 22,
      padding: 0,
      borderRadius: 6,
      color: INK,
      '&:hover': {
        backgroundColor: '#f1f5f7',
      },
    },
  },

  streetViewPanel: {
    position: 'absolute',
    top: `calc(${EDGE + 12}px + ${TB} + env(safe-area-inset-top, 0px))`,
    left: 'calc(12px + env(safe-area-inset-left, 0px))',
    right: `calc(${TB} + ${EDGE + 12}px + env(safe-area-inset-right, 0px))`,
    bottom: 'calc(14px + var(--tl-status-bar-h, 0px))',
    zIndex: 1180,
    display: 'flex',
    flexDirection: 'column',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: SURFACE,
    border: `1px solid ${BORDER}`,
    boxShadow: '0 10px 28px rgba(16, 24, 40, 0.22)',
    fontFamily: FONT,

    '@media (max-width: 600px)': {
      top: `calc(${EDGE + 8}px + ${TB} + env(safe-area-inset-top, 0px))`,
      left: 'calc(8px + env(safe-area-inset-left, 0px))',
      bottom: 'calc(10px + var(--tl-status-bar-h, 0px))',
      borderRadius: 10,
    },
  },

  streetViewPanelWide: {
    right: `calc(2 * ${TB} + ${EDGE + 18}px + env(safe-area-inset-right, 0px))`,
  },

  streetViewHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    padding: '6px 10px 6px 12px',
    backgroundColor: SURFACE,
    borderBottom: `1px solid ${BORDER}`,
    minHeight: 40,
    boxSizing: 'border-box',
    flex: '0 0 auto',
  },

  streetViewTitleWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },

  streetViewTitle: {
    fontSize: 13,
    fontWeight: 700,
    color: INK,
    whiteSpace: 'nowrap',
  },

  streetViewStatus: {
    fontSize: 12,
    color: '#64748b',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    minWidth: 0,
  },

  streetViewBody: {
    position: 'relative',
    flex: '1 1 auto',
    minHeight: 140,
    backgroundColor: '#e2e8f0',
  },

  streetViewCanvas: {
    position: 'absolute',
    inset: 0,
  },

  streetViewEmpty: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    textAlign: 'center',
    fontSize: 13,
    color: '#475569',
    backgroundColor: '#f8fafc',
    pointerEvents: 'none',
  },

  streetViewCloseBtn: {
    '&&': {
      width: 30,
      height: 30,
      minWidth: 30,
      minHeight: 30,
      borderRadius: 8,
      color: INK,
      flexShrink: 0,
      '&:hover': {
        backgroundColor: '#f1f5f7',
      },
    },
  },

  layersPaper: {
    '&&': {
      fontFamily: FONT,
      borderRadius: 10,
      border: `1px solid ${BORDER}`,
      boxShadow: '0 4px 14px rgba(16, 24, 40, 0.14)',
      backgroundColor: SURFACE,
      color: INK,
      padding: '8px 14px',
      minWidth: 'min(192px, calc(100vw - 96px))',
      marginRight: 10,
    },
  },

  layerOption: {
    '&&': {
      margin: 0,
      padding: '2px 0',
      minHeight: 32,
      '& .MuiRadio-root': {
        padding: '5px 8px',
      },
      '& .MuiFormControlLabel-label': {
        fontFamily: FONT,
        fontSize: 13.5,
        fontWeight: 500,
        color: INK,
        lineHeight: 1.35,
      },
    },
  },
}));

const computeDistanceMeters = (a, b) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sin1 = Math.sin(dLat / 2);
  const sin2 = Math.sin(dLng / 2);
  const h = sin1 * sin1 + Math.cos(lat1) * Math.cos(lat2) * sin2 * sin2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

const formatDistance = (meters) =>
  meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;

const isValidLatLng = (lat, lng) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180;

const getTargetCoords = (selectedPosition, positions, map) => {
  if (selectedPosition) {
    const lat = Number(selectedPosition.latitude ?? selectedPosition.lat);
    const lng = Number(selectedPosition.longitude ?? selectedPosition.lng);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  const first = positions.find((position) =>
    isValidLatLng(
      Number(position.latitude ?? position.lat),
      Number(position.longitude ?? position.lng),
    ),
  );

  if (first) {
    return {
      lat: Number(first.latitude ?? first.lat),
      lng: Number(first.longitude ?? first.lng),
    };
  }

  const center = map?.getCenter?.();
  if (center) return { lat: center.lat(), lng: center.lng() };

  return null;
};

const ensureStreetViewLib = async () => {
  const gm = window.google?.maps;
  if (!gm) return false;
  if (gm.StreetViewService && gm.StreetViewPanorama) return true;
  try {
    await gm.importLibrary?.('streetView');
  } catch {
    // handled below
  }
  return Boolean(gm.StreetViewService && gm.StreetViewPanorama);
};

const Tip = ({ title, children }) => (
  <Tooltip
    title={title}
    placement="left"
    arrow
    enterTouchDelay={400}
    leaveTouchDelay={1200}
  >
    {children}
  </Tooltip>
);

const MapToolbars = ({
  map: mapProp = null,
  filteredPositions = [],
  selectedPosition = null,
  setMapStyleAnchor,
  showTraffic,
  onToggleTraffic,
  showStreetView,
  onToggleStreetView,
  isFullMap,
  onToggleFullMap,
  showMarkers,
  onToggleMarkers,
  showGeofences,
  onToggleGeofences,
  isMeasureActive,
  onMeasureDistance,
  showRoutes,
  onToggleRoutes,
  showTails,
  onToggleTails,
  showLabels,
  onToggleLabels,
  isClusterActive,
  onToggleCluster,
  onOpenNotifications,
  isAlertsActive = false,
  unreadAlertCount = 0,
}) => {
  const mapContext = useMap();
  const map = mapProp || mapContext?.map || null;
  const mapTypes = mapContext?.mapTypes || MAP_TYPES;
  const activeMapTypeId = mapContext?.mapTypeId || 'hybrid';
  const changeMapType = mapContext?.changeMapType;

  const toolbarRef = useRef(null);
  const bodyRef = useRef(null);
  const trafficLayerRef = useRef(null);
  const coverageLayerRef = useRef(null);
  const streetViewServiceRef = useRef(null);
  const streetViewContainerRef = useRef(null);
  const panoramaRef = useRef(null);
  const panoramaContainerRef = useRef(null);
  const projectionOverlayRef = useRef(null);
  const requestIdRef = useRef(0);
  const dragRef = useRef(null);
  const measurePointsRef = useRef([]);
  const measureLineRef = useRef(null);
  const measureMarkersRef = useRef([]);
  const measureClickListenerRef = useRef(null);

  const [internalFullMap, setInternalFullMap] = useState(false);
  const [internalTraffic, setInternalTraffic] = useState(false);
  const [internalStreetView, setInternalStreetView] = useState(false);
  const [streetViewTarget, setStreetViewTarget] = useState(null);
  const [streetViewLocationText, setStreetViewLocationText] = useState('');
  const [internalMeasure, setInternalMeasure] = useState(false);
  const [internalMarkers, setInternalMarkers] = useState(true);
  const [internalGeofences, setInternalGeofences] = useState(false);
  const [internalRoutes, setInternalRoutes] = useState(true);
  const [internalTails, setInternalTails] = useState(true);
  const [internalLabels, setInternalLabels] = useState(true);
  const [internalCluster, setInternalCluster] = useState(false);
  const [layersAnchorEl, setLayersAnchorEl] = useState(null);
  const [measureLabel, setMeasureLabel] = useState('');
  const [pointCount, setPointCount] = useState(0);
  const [ghost, setGhost] = useState(null);
  const [twoColumns, setTwoColumns] = useState(false);

  const fullMapActive = typeof isFullMap === 'boolean' ? isFullMap : internalFullMap;
  const trafficActive = typeof showTraffic === 'boolean' ? showTraffic : internalTraffic;
  const streetViewActive =
    typeof showStreetView === 'boolean' ? showStreetView : internalStreetView;
  const measureActive =
    typeof isMeasureActive === 'boolean' ? isMeasureActive : internalMeasure;
  const markersActive = typeof showMarkers === 'boolean' ? showMarkers : internalMarkers;
  const geofencesActive =
    typeof showGeofences === 'boolean' ? showGeofences : internalGeofences;
  const routesActive = typeof showRoutes === 'boolean' ? showRoutes : internalRoutes;
  const tailsActive = typeof showTails === 'boolean' ? showTails : internalTails;
  const labelsActive = typeof showLabels === 'boolean' ? showLabels : internalLabels;
  const clusterActive = typeof isClusterActive === 'boolean' ? isClusterActive : internalCluster;

  const notificationCount = Number(unreadAlertCount) || 0;
  const positions = Array.isArray(filteredPositions) ? filteredPositions : [];
  const dragging = ghost !== null;

  const selectedRef = useRef(selectedPosition);
  const positionsRef = useRef(positions);
  const streetViewActiveRef = useRef(streetViewActive);
  selectedRef.current = selectedPosition;
  positionsRef.current = positions;
  streetViewActiveRef.current = streetViewActive;

  const selectedKey = selectedPosition?.deviceId ?? selectedPosition?.id ?? null;

  const { classes, cx } = useStyles();

  useLayoutEffect(() => {
    const el = toolbarRef.current;
    const host = el?.offsetParent || el?.parentElement;
    if (!el || !host) return undefined;

    let frame = 0;
    const measure = () => {
      // el already stops above the status card, so its height is the room we have.
      const room = el.clientHeight;
      if (!room) return;

      const max = window.matchMedia(SMALL_QUERY).matches ? TB_SMALL : TB_MAX;
      const oneColumn = Math.floor((room - GROUP_GAPS * GAP) / BUTTONS_ONE_COLUMN);
      const two = oneColumn < TB_MIN;
      const size = two
        ? Math.max(24, Math.min(max, Math.floor((room - GAP) / BUTTONS_TWO_COLUMNS)))
        : Math.min(max, oneColumn);

      host.style.setProperty('--tl-tb', `${size}px`);
      setTwoColumns(two);
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    measure();

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    observer?.observe(el);
    window.addEventListener('tracklink:statusbar-height', schedule);

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('tracklink:statusbar-height', schedule);
      host.style.removeProperty('--tl-tb');
    };
  }, []);

  useEffect(() => {
    setLayersAnchorEl(null);
  }, [twoColumns]);

  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return undefined;
    const root = document.documentElement;
    const publish = () => {
      const width = Math.ceil(el.getBoundingClientRect().width);
      if (width) root.style.setProperty('--tl-map-controls-w', `${width + EDGE * 2}px`);
    };
    publish();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
    observer?.observe(el);
    window.addEventListener('resize', publish);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', publish);
      root.style.removeProperty('--tl-map-controls-w');
    };
  }, [twoColumns]);

  useEffect(() => {
    if (!map || !window.google?.maps?.TrafficLayer) return undefined;

    if (!trafficLayerRef.current) {
      trafficLayerRef.current = new window.google.maps.TrafficLayer();
    }

    trafficLayerRef.current.setMap(trafficActive ? map : null);

    return () => {
      trafficLayerRef.current?.setMap(null);
    };
  }, [map, trafficActive]);

  useEffect(() => {
    const clearMeasurement = () => {
      if (measureClickListenerRef.current) {
        measureClickListenerRef.current.remove();
        measureClickListenerRef.current = null;
      }
      if (measureLineRef.current) {
        measureLineRef.current.setMap(null);
        measureLineRef.current = null;
      }
      measureMarkersRef.current.forEach((m) => m.setMap(null));
      measureMarkersRef.current = [];
      measurePointsRef.current = [];
      setMeasureLabel('');
      setPointCount(0);
    };

    if (!map || !measureActive || !window.google?.maps?.Polyline) {
      clearMeasurement();
      return undefined;
    }

    setMeasureLabel('0 m');
    setPointCount(0);

    const line = new window.google.maps.Polyline({
      map,
      path: [],
      strokeColor: PRIMARY,
      strokeOpacity: 0.95,
      strokeWeight: 3,
      clickable: false,
    });
    measureLineRef.current = line;

    const listener = map.addListener('click', (e) => {
      if (!e?.latLng) return;
      const pt = { lat: e.latLng.lat(), lng: e.latLng.lng() };
      const nextPts = [...measurePointsRef.current, pt];
      measurePointsRef.current = nextPts;
      setPointCount(nextPts.length);
      line.setPath(nextPts);

      const gm = window.google.maps;
      if (gm.Marker) {
        const marker = new gm.Marker({
          map,
          position: pt,
          clickable: false,
          icon: {
            path: gm.SymbolPath.CIRCLE,
            scale: 5,
            fillColor: PRIMARY,
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2,
          },
        });
        measureMarkersRef.current.push(marker);
      }

      let totalMeters = 0;
      for (let i = 1; i < nextPts.length; i += 1) {
        totalMeters += computeDistanceMeters(nextPts[i - 1], nextPts[i]);
      }

      setMeasureLabel(formatDistance(totalMeters));
    });

    measureClickListenerRef.current = listener;

    return () => {
      clearMeasurement();
    };
  }, [map, measureActive]);

  const disposePanorama = useCallback(() => {
    requestIdRef.current += 1;
    if (panoramaRef.current) {
      try {
        panoramaRef.current.setVisible(false);
      } catch {
        // ignore
      }
    }
    panoramaRef.current = null;
    panoramaContainerRef.current = null;
  }, []);

  const openPanoramaAtLocation = useCallback(async (location, radius = 250) => {
    if (!location) return;

    requestIdRef.current += 1;
    const requestId = requestIdRef.current;

    setStreetViewLocationText('Loading street imagery...');

    const ready = await ensureStreetViewLib();
    if (requestId !== requestIdRef.current) return;

    const gMaps = window.google?.maps;
    if (!ready || !gMaps) {
      setStreetViewLocationText('No Street View available (library not loaded)');
      return;
    }

    if (!streetViewServiceRef.current) {
      streetViewServiceRef.current = new gMaps.StreetViewService();
    }

    const lookup = async (searchRadius) => {
      try {
        const result = await streetViewServiceRef.current.getPanorama({
          location,
          radius: searchRadius,
          source: gMaps.StreetViewSource.OUTDOOR,
        });
        return result?.data || null;
      } catch {
        return null;
      }
    };

    let data = await lookup(radius);
    if (!data?.location && radius < 600) data = await lookup(600);

    if (requestId !== requestIdRef.current || !streetViewActiveRef.current) return;

    if (!data?.location) {
      setStreetViewLocationText('No Street View available at this location');
      panoramaRef.current?.setVisible(false);
      return;
    }

    setStreetViewLocationText(data.location.description || 'Street View');

    const container = streetViewContainerRef.current;
    if (!container) return;

    if (panoramaRef.current && panoramaContainerRef.current !== container) {
      panoramaRef.current.setVisible(false);
      panoramaRef.current = null;
    }

    if (!panoramaRef.current) {
      panoramaRef.current = new gMaps.StreetViewPanorama(container, {
        pano: data.location.pano,
        position: data.location.latLng,
        pov: { heading: 0, pitch: 0 },
        zoom: 1,
        zoomControl: true,
        panControl: true,
        linksControl: true,
        addressControl: true,
        fullscreenControl: false,
        enableCloseButton: false,
        scrollwheel: true,
        visible: true,
      });
      panoramaContainerRef.current = container;
    } else {
      panoramaRef.current.setPano(data.location.pano);
      panoramaRef.current.setPosition(data.location.latLng);
      panoramaRef.current.setPov({ heading: 0, pitch: 0 });
      panoramaRef.current.setZoom(1);
      panoramaRef.current.setVisible(true);
    }

    requestAnimationFrame(() => {
      gMaps.event?.trigger?.(panoramaRef.current, 'resize');
    });
  }, []);

  useEffect(() => {
    if (!streetViewActive) {
      disposePanorama();
      setStreetViewLocationText('');
      return;
    }

    const coords =
      streetViewTarget || getTargetCoords(selectedRef.current, positionsRef.current, map);

    if (coords) {
      openPanoramaAtLocation(coords, streetViewTarget ? 120 : 250);
    } else {
      setStreetViewLocationText('No coordinates selected on map');
    }
  }, [streetViewActive, streetViewTarget, map, openPanoramaAtLocation, disposePanorama]);

  useEffect(() => {
    setStreetViewTarget(null);
  }, [selectedKey]);

  useEffect(() => () => disposePanorama(), [disposePanorama]);

  useEffect(() => {
    if (!map) return undefined;
    let cancelled = false;

    const apply = async () => {
      const show = dragging || streetViewActive;
      if (!show) {
        coverageLayerRef.current?.setMap(null);
        return;
      }
      const ready = await ensureStreetViewLib();
      const gm = window.google?.maps;
      if (cancelled || !ready || !gm?.StreetViewCoverageLayer) return;
      if (!coverageLayerRef.current) {
        coverageLayerRef.current = new gm.StreetViewCoverageLayer();
      }
      coverageLayerRef.current.setMap(map);
    };

    apply();

    return () => {
      cancelled = true;
    };
  }, [map, dragging, streetViewActive]);

  useEffect(
    () => () => {
      coverageLayerRef.current?.setMap(null);
    },
    [],
  );

  useEffect(() => {
    const googleMaps = window.google?.maps;
    if (!map || !googleMaps?.OverlayView) return undefined;

    map.setOptions({ streetViewControl: false });

    class ProjectionOverlay extends googleMaps.OverlayView {
      onAdd() {}

      draw() {}

      onRemove() {}
    }

    const overlay = new ProjectionOverlay();
    overlay.setMap(map);
    projectionOverlayRef.current = overlay;

    return () => {
      overlay.setMap(null);
      projectionOverlayRef.current = null;
    };
  }, [map]);

  const latLngFromClient = useCallback(
    (clientX, clientY) => {
      const googleMaps = window.google?.maps;
      const mapElement = map?.getDiv?.();
      const projection = projectionOverlayRef.current?.getProjection?.();
      if (!googleMaps || !mapElement || !projection) return null;

      const rect = mapElement.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }

      const under = document.elementFromPoint(clientX, clientY);
      if (under?.closest?.('[role="toolbar"]')) return null;

      const location = projection.fromContainerPixelToLatLng(
        new googleMaps.Point(clientX - rect.left, clientY - rect.top),
      );

      return location ? { lat: location.lat(), lng: location.lng() } : null;
    },
    [map],
  );

  const openStreetView = useCallback(
    (target) => {
      setStreetViewTarget(target || null);
      setInternalStreetView(true);
      onToggleStreetView?.(true);
    },
    [onToggleStreetView],
  );

  const closeStreetView = useCallback(() => {
    setStreetViewTarget(null);
    setInternalStreetView(false);
    onToggleStreetView?.(false);
  }, [onToggleStreetView]);

  const handleStreetViewClick = () => {
    if (streetViewActive) {
      closeStreetView();
    } else {
      openStreetView(null);
    }
  };

  const handlePegmanPointerDown = (event) => {
    if (event.button != null && event.button !== 0) return;
    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePegmanPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;

    if (
      !drag.moved &&
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_THRESHOLD_PX
    ) {
      return;
    }

    drag.moved = true;
    setGhost({ x: event.clientX, y: event.clientY });
  };

  const finishPegmanDrag = (event, cancelled) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;

    dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);

    if (!drag.moved) {
      if (!cancelled) handleStreetViewClick();
      return;
    }

    setGhost(null);
    if (cancelled) return;

    const location = latLngFromClient(event.clientX, event.clientY);
    if (location) openStreetView(location);
  };

  const handlePegmanKeyClick = (event) => {
    if (event.detail === 0) handleStreetViewClick();
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setInternalFullMap(active);
      onToggleFullMap?.(active);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [onToggleFullMap]);

  const toolClass = (active, hasDivider = false) =>
    cx(classes.tool, hasDivider && classes.divider, active && classes.toolActive);

  const handleToggleFull = async () => {
    const mapElement = map?.getDiv?.();
    const fullscreenTarget =
      document.getElementById('main-page-renderer') || mapElement?.parentElement;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      if (fullscreenTarget?.requestFullscreen) {
        await fullscreenTarget.requestFullscreen();
        return;
      }
    } catch {
      // Fallback
    }

    const next = !fullMapActive;
    setInternalFullMap(next);
    onToggleFullMap?.(next);
  };

  const handleLayersClick = (event) => {
    setLayersAnchorEl((prev) => (prev ? null : event.currentTarget));
    setMapStyleAnchor?.(event.currentTarget);
  };

  const handleSelectMapType = (event) => {
    changeMapType?.(event.target.value);
    setLayersAnchorEl(null);
  };

  const handleMeasureClick = () => {
    const next = !measureActive;
    setInternalMeasure(next);
    onMeasureDistance?.(next);
  };

  const handleCloseMeasure = () => {
    setInternalMeasure(false);
    onMeasureDistance?.(false);
  };

  const handleLocate = () => {
    if (!map) return;

    const target = getTargetCoords(selectedPosition, positions, map);
    if (target) {
      map.panTo(target);
      const currentZoom = map.getZoom();
      if (Number.isFinite(currentZoom) && currentZoom < 15) {
        map.setZoom(15);
      }
    }
  };

  const handleZoom = (delta) => {
    if (streetViewActive && panoramaRef.current) {
      const currentPanoZoom = panoramaRef.current.getZoom();
      const baseZoom = Number.isFinite(currentPanoZoom) ? currentPanoZoom : 1;
      panoramaRef.current.setZoom(Math.max(0, Math.min(4, baseZoom + delta)));
      return;
    }

    if (!map) return;
    const current = map.getZoom();
    if (Number.isFinite(current)) {
      map.setZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, current + delta)));
    }
  };

  const handleNotifications = () => {
    if (typeof onOpenNotifications === 'function') {
      onOpenNotifications();
    } else {
      window.location.assign('/alerts');
    }
  };

  const makeToggle = (current, setInternal, callback) => () => {
    const next = !current;
    setInternal(next);
    callback?.(next);
  };

  const toggleGeofences = makeToggle(geofencesActive, setInternalGeofences, onToggleGeofences);
  const toggleMarkers = makeToggle(markersActive, setInternalMarkers, onToggleMarkers);
  const toggleCluster = makeToggle(clusterActive, setInternalCluster, onToggleCluster);
  const toggleRoutes = makeToggle(routesActive, setInternalRoutes, onToggleRoutes);
  const toggleTails = makeToggle(tailsActive, setInternalTails, onToggleTails);
  const toggleTraffic = makeToggle(trafficActive, setInternalTraffic, onToggleTraffic);
  const toggleLabels = makeToggle(labelsActive, setInternalLabels, onToggleLabels);

  const showStreetViewFallback =
    streetViewLocationText &&
    (streetViewLocationText.includes('No Street View') ||
      streetViewLocationText.includes('No coordinates'));

  const measureGroup = (
    <div className={classes.group}>
      <Tip title={measureActive && measureLabel ? `Ruler: ${measureLabel}` : 'Measure Distance'}>
        <IconButton
          aria-label="Measure distance"
          className={toolClass(measureActive)}
          size="small"
          onClick={handleMeasureClick}
        >
          <StraightenIcon />
        </IconButton>
      </Tip>

      <Tip title="Locate Selected Vehicle">
        <span style={{ display: 'contents' }}>
          <IconButton
            aria-label="Locate selected vehicle"
            className={toolClass(false, true)}
            size="small"
            onClick={handleLocate}
            disabled={!map}
          >
            <GpsFixedIcon />
          </IconButton>
        </span>
      </Tip>
    </div>
  );

  const fullscreenGroup = (
    <div className={classes.group}>
      <Tip title={fullMapActive ? 'Exit Fullscreen' : 'Fullscreen'}>
        <IconButton
          aria-label="Toggle fullscreen"
          className={toolClass(fullMapActive)}
          size="small"
          onClick={handleToggleFull}
        >
          <ZoomOutMapIcon />
        </IconButton>
      </Tip>
    </div>
  );

  const layersGroup = (
    <div className={classes.group}>
      <Tip title="Map Layers">
        <IconButton
          aria-label="Map layers"
          className={toolClass(Boolean(layersAnchorEl))}
          size="small"
          onClick={handleLayersClick}
        >
          <MapIcon />
        </IconButton>
      </Tip>
    </div>
  );

  const toolsGroup = (
    <div className={classes.group}>
      <Tip title="Cluster">
        <IconButton
          aria-label="Toggle clustering"
          className={toolClass(clusterActive)}
          size="small"
          onClick={toggleCluster}
        >
          <BubbleChartIcon />
        </IconButton>
      </Tip>

      <Tip title="Objects">
        <IconButton
          aria-label="Toggle objects"
          className={toolClass(markersActive, true)}
          size="small"
          onClick={toggleMarkers}
        >
          <NearMeIcon />
        </IconButton>
      </Tip>

      <Tip title="Geofence">
        <IconButton
          aria-label="Toggle geofences"
          className={toolClass(geofencesActive, true)}
          size="small"
          onClick={toggleGeofences}
        >
          <RadioButtonUncheckedIcon />
        </IconButton>
      </Tip>

      <Tip title="Routes">
        <IconButton
          aria-label="Toggle routes"
          className={toolClass(routesActive, true)}
          size="small"
          onClick={toggleRoutes}
        >
          <RouteIcon />
        </IconButton>
      </Tip>

      <Tip title="Object Names">
        <IconButton
          aria-label="Toggle object labels"
          className={toolClass(labelsActive, true)}
          size="small"
          onClick={toggleLabels}
        >
          <ObjectNameIcon />
        </IconButton>
      </Tip>

      <Tip title="Tail">
        <IconButton
          aria-label="Toggle tails"
          className={toolClass(tailsActive, true)}
          size="small"
          onClick={toggleTails}
        >
          <TailArrowDotsIcon />
        </IconButton>
      </Tip>

      <Tip title="Traffic">
        <IconButton
          aria-label="Toggle traffic"
          className={toolClass(trafficActive, true)}
          size="small"
          onClick={toggleTraffic}
        >
          <TrafficIcon />
        </IconButton>
      </Tip>

      <Tip title="Street View: click, or drag Pegman onto the map">
        <IconButton
          aria-label="Street View Pegman"
          aria-pressed={streetViewActive}
          className={cx(
            classes.tool,
            classes.divider,
            streetViewActive ? classes.pegmanActive : classes.pegmanTool,
          )}
          size="small"
          onPointerDown={handlePegmanPointerDown}
          onPointerMove={handlePegmanPointerMove}
          onPointerUp={(event) => finishPegmanDrag(event, false)}
          onPointerCancel={(event) => finishPegmanDrag(event, true)}
          onClick={handlePegmanKeyClick}
          onContextMenu={(event) => event.preventDefault()}
          onDragStart={(event) => event.preventDefault()}
        >
          <PegmanIcon />
        </IconButton>
      </Tip>

      <Tip
        title={
          notificationCount > 0
            ? `Notifications & Alerts (${notificationCount})`
            : 'Notifications & Alerts'
        }
      >
        <IconButton
          aria-label="Notifications and alerts"
          className={cx(
            toolClass(isAlertsActive, true),
            notificationCount > 0 && !isAlertsActive && classes.toolAlert,
          )}
          size="small"
          onClick={handleNotifications}
        >
          <Badge
            badgeContent={notificationCount}
            color="error"
            max={99}
            invisible={notificationCount === 0}
            className={classes.badge}
          >
            {notificationCount > 0 ? <NotificationsActiveIcon /> : <NotificationsIcon />}
          </Badge>
        </IconButton>
      </Tip>
    </div>
  );

  const zoomGroup = (
    <div className={classes.group}>
      <Tip title="Zoom In">
        <span style={{ display: 'contents' }}>
          <IconButton
            aria-label="Zoom in"
            className={toolClass(false)}
            size="small"
            onClick={() => handleZoom(1)}
            disabled={!map && !streetViewActive}
          >
            <AddIcon />
          </IconButton>
        </span>
      </Tip>

      <Tip title="Zoom Out">
        <span style={{ display: 'contents' }}>
          <IconButton
            aria-label="Zoom out"
            className={toolClass(false, true)}
            size="small"
            onClick={() => handleZoom(-1)}
            disabled={!map && !streetViewActive}
          >
            <RemoveIcon />
          </IconButton>
        </span>
      </Tip>
    </div>
  );

  return (
    <>
      {streetViewActive && (
        <div
          className={cx(classes.streetViewPanel, twoColumns && classes.streetViewPanelWide)}
          role="region"
          aria-label="Street View"
        >
          <div className={classes.streetViewHeader}>
            <div className={classes.streetViewTitleWrap}>
              <PegmanIcon sx={{ fontSize: 20, color: PEGMAN_ORANGE, flexShrink: 0 }} />
              <span className={classes.streetViewTitle}>Street View</span>
              {streetViewLocationText && (
                <span className={classes.streetViewStatus}>· {streetViewLocationText}</span>
              )}
            </div>
            <IconButton
              aria-label="Close Street View"
              className={classes.streetViewCloseBtn}
              size="small"
              onClick={closeStreetView}
            >
              <CloseIcon sx={{ fontSize: 17 }} />
            </IconButton>
          </div>
          <div className={classes.streetViewBody}>
            <div ref={streetViewContainerRef} className={classes.streetViewCanvas} />
            {showStreetViewFallback && (
              <div className={classes.streetViewEmpty}>{streetViewLocationText}</div>
            )}
          </div>
        </div>
      )}

      {measureActive && (
        <div className={classes.rulerBox} role="status" aria-live="polite">
          <StraightenIcon sx={{ fontSize: 16, color: PRIMARY }} />
          <span>{pointCount === 0 ? 'Click map to measure' : `${pointCount} pts`}</span>
          <span className={classes.rulerValue}>{measureLabel || '0 m'}</span>
          <IconButton
            aria-label="Close ruler"
            className={classes.rulerClearBtn}
            size="small"
            onClick={handleCloseMeasure}
          >
            <CloseIcon sx={{ fontSize: 14 }} />
          </IconButton>
        </div>
      )}

      <div
        ref={toolbarRef}
        className={classes.toolbarContainer}
        role="toolbar"
        aria-label="Map tools"
      >
        {!twoColumns && (
          <div className={classes.topStack}>
            {fullscreenGroup}
            {layersGroup}
            {measureGroup}
          </div>
        )}

        <div ref={bodyRef} className={classes.body}>
          {twoColumns ? (
            <>
              <div className={classes.column}>
                {fullscreenGroup}
                {layersGroup}
                {measureGroup}
                {zoomGroup}
              </div>
              <div className={classes.column}>{toolsGroup}</div>
            </>
          ) : (
            <div className={classes.column}>
              {toolsGroup}
              {zoomGroup}
            </div>
          )}
        </div>
      </div>

      {ghost &&
        createPortal(
          <div
            className={classes.pegmanGhost}
            style={{ transform: `translate3d(${ghost.x - 20}px, ${ghost.y - 38}px, 0)` }}
            aria-hidden="true"
          >
            <PegmanIcon />
          </div>,
          document.body,
        )}

      <Popover
        container={() => document.fullscreenElement || document.body}
        open={Boolean(layersAnchorEl && typeof changeMapType === 'function')}
        anchorEl={layersAnchorEl}
        onClose={() => setLayersAnchorEl(null)}
        anchorOrigin={{ vertical: 'center', horizontal: 'left' }}
        transformOrigin={{ vertical: 'center', horizontal: 'right' }}
        slotProps={{
          root: { sx: { zIndex: 1500 } },
          paper: { className: classes.layersPaper },
        }}
      >
        <RadioGroup value={activeMapTypeId} onChange={handleSelectMapType}>
          {mapTypes.map((type) => (
            <FormControlLabel
              key={type.id}
              value={type.id}
              control={
                <Radio
                  size="small"
                  sx={{
                    color: PRIMARY,
                    '&.Mui-checked': { color: PRIMARY },
                  }}
                />
              }
              label={type.title}
              className={classes.layerOption}
            />
          ))}
        </RadioGroup>
      </Popover>
    </>
  );
};

export default memo(MapToolbars);