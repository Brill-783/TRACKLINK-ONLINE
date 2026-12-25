import React, {
  Component,
  memo,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Box, Button, Skeleton, Typography } from '@mui/material';
import { useLocation } from 'react-router-dom';
import { useSelector, shallowEqual } from 'react-redux';

import { useHistoryState } from '../map/historyStore';
import { BRAND } from '../brand';
import useLatestPositions from '../map/Objectsmaker/useLatestPositions';
/* Pages loaded directly: click swaps page instantly, no lazy chunk wait.
   URL and page change together, like Quadratex. */
import HomePage from '../pages/home';
import { LanguagesPage } from '../languages';
import { ObjectsPage } from '../pages/objects';
import { ChannelsPage } from '../pages/channel';
import { PortsPage } from '../pages/ports';
import { ServerPage } from '../pages/server';
import { LogsPage } from '../pages/logs';
import { CommandsPage } from '../pages/commands';
import { NotificationsPage } from '../pages/notification';
import { AlertsPage } from '../pages/alerts/Index';
import { MaintenancesPage } from '../pages/maintenance';
import { DriversPage } from '../pages/drivers/Index';
import { GroupsPage } from '../pages/groups/Index';
import GeofencesPage from '../pages/geofence/GeofencesPage';
const GeofenceMapLayer = lazy(() => import('../pages/geofence/GeofenceMapLayer'));
import { MediaPage } from '../pages/media/Index';
import ReportsPage from '../pages/reports/ReportsPage';
import { HistoryPage } from '../pages/history/Index';
import { Client } from '../clients';


/* Status cards are large, so they load after the map shell. */
const StatusCard = lazy(() => import('../statuscard'));

const HistoryStatusCard = lazy(() =>
  import('../statuscard').then((m) => ({ default: m.HistoryStatusCard }))
);

/* Lazy-loaded map components */
const MapView = lazy(() => import('../map/MapView'));

const ObjectsMapLayer = lazy(() =>
  import('../map/ObjectsMapLayer')
);

const HistoryMapLayer = lazy(() =>
  import('../map/HistoryMapLayer')
);


const MAP_ROUTES = new Set([
  '/map',
  '/objects',
  '/vehicles',
  '/alerts',
  '/history',
  '/geofences',
  '/geofence',
]);

const MAP_PANEL_OFFSET = {
  sm: 'clamp(270px, 24vw, 330px)',
  md: 'clamp(290px, 23vw, 345px)',
  lg: 'clamp(300px, 22vw, 355px)',
  collapsed: '68px',
};

const MAP_TOOLBAR_OFFSET = { xs: 44, sm: 48 };
const BOTTOM_CLEARANCE = { xs: 6, sm: 8 };
const PANEL_GAP = 12;
const EMPTY_LIST = [];
const NOOP = () => {};

/* Extract devices from Redux state */
const extractDevicesList = (state) => {
  const candidates = [
    state?.devices?.items,
    state?.devices?.byId,
    state?.devices?.entities,
    state?.devices?.list,
    state?.objects?.items,
    state?.objects?.byId,
    state?.objects?.entities,
    state?.objects?.list,
    state?.units?.items,
    state?.session?.devices,
  ];

  for (const source of candidates) {
    if (!source) continue;

    if (Array.isArray(source) && source.length > 0) {
      return source;
    }

    if (typeof source === 'object') {
      const list = Object.values(source).filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          (item.id != null || item.deviceId != null)
      );

      if (list.length > 0) return list;
    }
  }

  return EMPTY_LIST;
};

/* Extract positions from Redux state */
const extractPositionsList = (state) => {
  const source =
    state?.session?.positions ||
    state?.positions?.items ||
    state?.positions ||
    null;

  if (!source) return EMPTY_LIST;

  if (Array.isArray(source)) return source;

  if (typeof source === 'object') {
    return Object.values(source).filter(
      (position) =>
        position &&
        typeof position === 'object' &&
        position.deviceId != null
    );
  }

  return EMPTY_LIST;
};

/* Memoized page shells so keep-alive navigation does not re-render hidden
   pages and returning to a page stays instant. */
const MemoLanguagesPage = memo(LanguagesPage);
const MemoObjectsPage = memo(ObjectsPage);
const MemoChannelsPage = memo(ChannelsPage);
const MemoPortsPage = memo(PortsPage);
const MemoServerPage = memo(ServerPage);
const MemoLogsPage = memo(LogsPage);
const MemoCommandsPage = memo(CommandsPage);
const MemoNotificationsPage = memo(NotificationsPage);
const MemoMaintenancesPage = memo(MaintenancesPage);
const MemoDriversPage = memo(DriversPage);
const MemoGroupsPage = memo(GroupsPage);
const MemoGeofencesPage = memo(GeofencesPage);
const MemoMediaPage = memo(MediaPage);
const MemoReportsPage = memo(ReportsPage);
const MemoHistoryPage = memo(HistoryPage);
const MemoClient = memo(Client);

/* Grey placeholder rows while a page is loading */
const PageLoading = () => (
  <Box sx={{ width: '100%', height: '100%', p: 2, bgcolor: '#FFFFFF' }}>
    <Skeleton animation="wave" width="30%" height={36} />
    {Array.from({ length: 10 }, (_, i) => (
      <Skeleton key={i} animation="wave" height={34} />
    ))}
  </Box>
);

/* Instant panel shell for map routes: panel swaps immediately on click,
   content fills in. Never leave the old panel showing. */
const PanelLoading = () => (
  <Box sx={{ position:'absolute', top:12, left:12, width:'clamp(270px,24vw,340px)', maxWidth:'calc(100% - 24px)', bgcolor:'#FFFFFF', borderRadius:'14px', p:2, pointerEvents:'auto', boxShadow:'0 8px 28px rgba(15,23,42,.14)' }}>
    <Skeleton animation="wave" width="45%" height={30} />
    {Array.from({length:6},(_,i)=>(<Skeleton key={i} animation="wave" height={38} />))}
  </Box>
);

/* Page-level error boundary */
class RouteBoundary extends Component {
  constructor(props) {
    super(props);

    this.state = {
      hasError: false,
      message: '',
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Failed to load page.',
    };
  }

  componentDidCatch(error, info) {
    console.error('[TrackLink Page Error]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box
          sx={{
            p: 3,
            height: '100%',
            overflowY: 'auto',
            bgcolor: BRAND.shell,
            pointerEvents: 'auto',
          }}
        >
          <Typography
            variant="h6"
            sx={{
              fontWeight: 600,
              color: BRAND.ink,
              mb: 0.5,
            }}
          >
            {this.props.title || 'Page'}
          </Typography>

          <Typography
            variant="body2"
            sx={{ color: BRAND.status.offline.main }}
          >
            {this.state.message}
          </Typography>

          <Button
            variant="contained"
            size="small"
            disableElevation
            onClick={() => window.location.reload()}
            sx={{
              mt: 2,
              textTransform: 'none',
              bgcolor: BRAND.buttonBg,
              '&:hover': {
                bgcolor: BRAND.buttonHover,
              },
            }}
          >
            Reload page
          </Button>
        </Box>
      );
    }

    return this.props.children;
  }
}

/* Unknown route fallback */
const PlaceholderPage = ({ title }) => (
  <Box
    sx={{
      p: 3,
      height: '100%',
      overflowY: 'auto',
      bgcolor: BRAND.shell,
    }}
  >
    <Typography
      variant="h6"
      sx={{
        fontWeight: 600,
        color: BRAND.ink,
        mb: 0.5,
      }}
    >
      {title}
    </Typography>

    <Typography
      variant="body2"
      sx={{ color: BRAND.textSecondary }}
    >
      Page content is ready.
    </Typography>
  </Box>
);

/* Live vehicle status card */
const LiveStatusCard = ({
  selectedDeviceId,
  ...cardProps
}) => {
  const latest = useLatestPositions();

  const cardDeviceId = useMemo(() => {
    if (selectedDeviceId) return selectedDeviceId;

    const first = latest.find(
      (position) => position && position.deviceId != null
    );

    return first ? first.deviceId : null;
  }, [selectedDeviceId, latest]);

  const entry = useMemo(
    () =>
      cardDeviceId == null
        ? undefined
        : latest.find(
            (position) =>
              position &&
              String(position.deviceId) === String(cardDeviceId)
          ),
    [latest, cardDeviceId]
  );

  const storePosition = useSelector((state) =>
    cardDeviceId == null
      ? undefined
      : extractPositionsList(state).find(
          (position) =>
            position &&
            String(position.deviceId) === String(cardDeviceId)
        )
  );

  if (cardDeviceId == null) return null;

  return (
    <StatusCard
      deviceId={cardDeviceId}
      deviceData={
        entry?.rawDevice &&
        String(entry.rawDevice.id) === String(cardDeviceId)
          ? entry.rawDevice
          : undefined
      }
      position={storePosition || entry}
      {...cardProps}
    />
  );
};

const selectAlerts = (state) => {
  const source =
    state.alerts?.items ||
    state.alerts?.list ||
    state.events?.items ||
    state.events?.list ||
    state.notifications?.items ||
    state.notifications?.list ||
    state.session?.events ||
    EMPTY_LIST;

  return Array.isArray(source) ? source : Object.values(source || {});
};

const selectGeofences = (state) => {
  const source =
    state.geofences?.items || state.geofences?.list || EMPTY_LIST;

  return Array.isArray(source) ? source : Object.values(source || {});
};

/* Alerts data is read here so GPS updates don't re-render the whole page. */
const AlertsRoute = ({ onSelectUnit, ...props }) => {
  const alerts = useSelector(selectAlerts, shallowEqual);
  const devices = useSelector(extractDevicesList, shallowEqual);
  const geofences = useSelector(selectGeofences, shallowEqual);

  return (
    <AlertsPage
      {...props}
      alerts={alerts}
      events={alerts}
      devices={devices}
      geofences={geofences}
      onSelect={(alert) =>
        onSelectUnit(alert?.deviceId ?? alert?.device?.id ?? null)
      }
    />
  );
};

/* Main page renderer */
const MainPage = ({ routePath, routeTitle }) => {
  const { pathname } = useLocation();

  const rawPath = routePath || pathname || '';
  const activePath = rawPath.replace(/\/+$/, '').toLowerCase() || '/';

  const [selectedDeviceId, setSelectedDeviceId] = useState(null);
  const [statusCardExpanded, setStatusCardExpanded] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [historyCardExpanded, setHistoryCardExpanded] = useState(true);
  const [cardPinned, setCardPinned] = useState(false);

  const history = useHistoryState();

  const cardPinnedRef = useRef(cardPinned);
  cardPinnedRef.current = cardPinned;

  const historyPosition = useMemo(() => {
    const list = history.positions || EMPTY_LIST;

    const hasCoordinates = (position) =>
      position &&
      Number.isFinite(Number(position.latitude)) &&
      Number.isFinite(Number(position.longitude));

    if (hasCoordinates(list[history.index])) {
      return list[history.index];
    }

    return list.find(hasCoordinates);
  }, [history.positions, history.index]);

  const handleSelectUnit = useCallback((deviceId) => {
    if (!deviceId && cardPinnedRef.current) return;

    setSelectedDeviceId(deviceId ?? null);

    if (deviceId) {
      setStatusCardExpanded(true);
    }
  }, []);

  const handleToggleSidebarCollapse = useCallback((nextCollapsed) => {
    setSidebarCollapsed(Boolean(nextCollapsed));
  }, []);

  /* Route selection: renderPage(path) so visited pages can stay mounted (keep-alive) */
  const renderPage = (path) => {
    switch (path) {
      case '/home':
        return (
          <RouteBoundary title="Home">
            <HomePage
              onSelectUnit={handleSelectUnit}
              selectedDeviceId={selectedDeviceId}
            />
          </RouteBoundary>
        );

      case '/languages':
      case '/language':
        return (
          <RouteBoundary title="Languages">
            <LanguagesPage />
          </RouteBoundary>
        );

      case '/map':
      case '/objects':
      case '/vehicles':
        return (
          <RouteBoundary title="Objects">
            <ObjectsPage
              selectedDeviceId={selectedDeviceId}
              onSelectDevice={handleSelectUnit}
              collapsed={sidebarCollapsed}
              onToggleCollapse={handleToggleSidebarCollapse}
            />
          </RouteBoundary>
        );

      case '/alerts':
        return (
          <RouteBoundary title="Alerts">
            <AlertsRoute
              onSelectUnit={handleSelectUnit}
              selectedId={selectedDeviceId}
              collapsed={sidebarCollapsed}
              onToggleCollapse={handleToggleSidebarCollapse}
            />
          </RouteBoundary>
        );

      case '/notifications':
      case '/notification':
        return (
          <RouteBoundary title="Notifications">
            <NotificationsPage />
          </RouteBoundary>
        );

      case '/maintenances':
      case '/maintenance':
        return (
          <RouteBoundary title="Maintenances">
            <MaintenancesPage />
          </RouteBoundary>
        );

      case '/drivers':
      case '/driver':
        return (
          <RouteBoundary title="Drivers">
            <DriversPage />
          </RouteBoundary>
        );

      case '/groups':
      case '/group':
        return (
          <RouteBoundary title="Groups">
            <GroupsPage />
          </RouteBoundary>
        );

      case '/geofences':
      case '/geofence':
        return (
          <RouteBoundary title="Geofences">
            <GeofencesPage
              collapsed={sidebarCollapsed}
              onToggleCollapse={handleToggleSidebarCollapse}
            />
          </RouteBoundary>
        );

      case '/cameras':
      case '/camera':
      case '/media':
        return (
          <RouteBoundary title="Media">
            <MediaPage />
          </RouteBoundary>
        );

      case '/reports':
      case '/report':
        return (
          <RouteBoundary title="Reports">
            <ReportsPage />
          </RouteBoundary>
        );

      case '/history':
        return (
          <RouteBoundary title="History">
            <HistoryPage
              collapsed={sidebarCollapsed}
              onToggleCollapse={handleToggleSidebarCollapse}
            />
          </RouteBoundary>
        );

      case '/admin':
      case '/clients':
        return (
          <RouteBoundary title="Clients">
            <Client />
          </RouteBoundary>
        );

      case '/channels':
        return (
          <RouteBoundary title="Channels">
            <ChannelsPage />
          </RouteBoundary>
        );

      case '/ports':
        return (
          <RouteBoundary title="Ports">
            <PortsPage />
          </RouteBoundary>
        );

      case '/server':
      case '/settings':
      case '/settings/server':
        return (
          <RouteBoundary title="Server">
            <ServerPage />
          </RouteBoundary>
        );

      case '/logs':
        return (
          <RouteBoundary title="Logs">
            <LogsPage />
          </RouteBoundary>
        );

      case '/commands':
      case '/command':
      case '/send-command':
        return (
          <RouteBoundary title="Commands">
            <CommandsPage />
          </RouteBoundary>
        );

      default:
        return <PlaceholderPage title={routeTitle || 'Page'} />;
    }
  };

  // Keep-alive: once a page is opened it stays mounted (hidden), like Quadratex.
  // Returning to it is instant: no lazy reload, no refetch, no empty table.
  const visitedRef = useRef([activePath]);
  if (!visitedRef.current.includes(activePath)) visitedRef.current.push(activePath);
  const visited = visitedRef.current;

  const isMapRoute = MAP_ROUTES.has(activePath);
  const isHistoryRoute = activePath === '/history';

  const isGeofenceRoute =
    activePath === '/geofences' ||
    activePath === '/geofence';

  const showStatusCard =
    isMapRoute && !(isHistoryRoute && historyPosition);

  // Once the map has been opened, keep it alive and only hide it on other pages.
  const mapOpenedRef = useRef(isMapRoute);
  if (isMapRoute && !mapOpenedRef.current) mapOpenedRef.current = true;
  const mapOpened = mapOpenedRef.current;


  const computedPanelOffset = useMemo(() => {
    if (!isMapRoute) {
      return {
        xs: `${PANEL_GAP}px`,
        sm: `${PANEL_GAP}px`,
        md: `${PANEL_GAP}px`,
        lg: `${PANEL_GAP}px`,
      };
    }

    if (sidebarCollapsed) {
      return {
        xs: `${PANEL_GAP}px`,
        sm: MAP_PANEL_OFFSET.collapsed,
        md: MAP_PANEL_OFFSET.collapsed,
        lg: MAP_PANEL_OFFSET.collapsed,
      };
    }

    return {
      xs: `${PANEL_GAP}px`,
      sm: MAP_PANEL_OFFSET.sm,
      md: MAP_PANEL_OFFSET.md,
      lg: MAP_PANEL_OFFSET.lg,
    };
  }, [isMapRoute, sidebarCollapsed]);

  return (
    <Box
      id="main-page-renderer"
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',

        '--tl-panel-offset': computedPanelOffset.sm,
        '--tl-map-controls-w': `${MAP_TOOLBAR_OFFSET.sm}px`,
        '--tl-status-bottom': `${BOTTOM_CLEARANCE.sm}px`,

        '@media (max-width: 899.95px)': {
          '--tl-panel-offset': computedPanelOffset.xs,
          '--tl-map-controls-w': `${MAP_TOOLBAR_OFFSET.sm}px`,
          '--tl-status-bottom': `${BOTTOM_CLEARANCE.sm}px`,

          '--tl-ws-panel-h': showStatusCard
            ? statusCardExpanded
              ? 'calc(100% - 232px)'
              : 'calc(100% - 12px)'
            : historyCardExpanded
              ? 'calc(100% - 214px)'
              : 'calc(100% - 12px)',
        },

        '@media (max-width: 599.95px)': {
          '--tl-map-controls-w': `${MAP_TOOLBAR_OFFSET.xs}px`,
          '--tl-status-bottom': `${BOTTOM_CLEARANCE.xs}px`,
        },

        '@media (min-width: 900px)': {
          '--tl-panel-offset': computedPanelOffset.md,
        },

        '@media (min-width: 1200px)': {
          '--tl-panel-offset': computedPanelOffset.lg,
        },
      }}
    >
      <Box
        sx={{
          flex: '1 1 auto',
          width: '100%',
          minWidth: 0,
          minHeight: 0,
          position: 'relative',
          overflow: 'hidden',
          isolation: 'isolate',
        }}
      >
        {/* Map */}
        {mapOpened && (
          <Box
            aria-hidden={!isMapRoute}
            sx={{
              position: 'absolute',
              inset: 0,
              zIndex: 0,
              // opacity also hides markers that set their own visibility
              // Never hide the map: visibility:hidden makes the map drop
              // tiles and reset zoom. Non-map pages cover it (opaque, zIndex 1).
              opacity: 1,
              visibility: 'visible',
              pointerEvents: isMapRoute ? 'auto' : 'none',
            }}
          >
            <Suspense fallback={null}>
              <MapView>
                <Suspense fallback={null}>
                  <ObjectsMapLayer
                    selectedId={selectedDeviceId}
                    onSelect={handleSelectUnit}
                  />
                </Suspense>

                {isHistoryRoute && (
                  <Suspense fallback={null}>
                    <HistoryMapLayer />
                  </Suspense>
                )}

                {isGeofenceRoute && (
                  <Suspense fallback={null}>
                    <GeofenceMapLayer />
                  </Suspense>
                )}
              </MapView>
            </Suspense>
          </Box>
        )}

        {/* Page content */}
        <Box
          sx={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            height: '100%',
            minWidth: 0,
            minHeight: 0,
            pointerEvents: isMapRoute ? 'none' : 'auto',
          }}
        >
          {visited.map((path) => {
            const active = path === activePath;
            const pathIsMap = MAP_ROUTES.has(path);
            return (
              <Box key={path} aria-hidden={!active} sx={{
                position: pathIsMap ? 'relative' : 'absolute', inset: pathIsMap ? undefined : 0,
                width: '100%', height: '100%', minHeight: 0,
                display: active ? 'block' : 'none',
                pointerEvents: active && !pathIsMap ? 'auto' : active ? 'none' : 'none',
                bgcolor: pathIsMap ? 'transparent' : '#FFFFFF',
              }}>
                <Suspense fallback={pathIsMap ? <PanelLoading /> : <PageLoading />}>
                  {renderPage(path)}
                </Suspense>
              </Box>
            );
          })}
        </Box>
      </Box>

      <Suspense fallback={null}>
        {/* History status */}
        {isHistoryRoute && historyPosition && (
          <HistoryStatusCard
            deviceId={
              history.deviceId ?? historyPosition.deviceId
            }
            position={historyPosition}
            positions={history.positions}
            index={history.index}
            expanded={historyCardExpanded}
            onExpandedChange={setHistoryCardExpanded}
          />
        )}

        {/* Live vehicle status */}
        {showStatusCard && (
          <LiveStatusCard
            selectedDeviceId={selectedDeviceId}
            expanded={statusCardExpanded}
            onExpandedChange={setStatusCardExpanded}
            pinned={cardPinned}
            onPinnedChange={setCardPinned}
          />
        )}
      </Suspense>
    </Box>
  );
};

export { MainPage };
export default memo(MainPage);
