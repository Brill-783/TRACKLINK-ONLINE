import React, { useEffect, useRef } from 'react';
import {
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';
import { useDispatch, useSelector, useStore } from 'react-redux';

import AppNavigation from './navigation/AppNavigation';
import ProtectedRoute from './navigation/ProtectedRoute';
import SocketController from './common/SocketController';
import PreloadController from './common/PreloadController';

import LoginPage from './auth/LoginPage';
import ForgotPassword from './auth/ForgotPassword';

import RouteGate from './loader/RouteGate';

import AlertToastHost from './pages/alerts/AlertToastHost';
import { devicesActions, positionsActions } from './store';
import { TrackLinkAppLoader } from './brand';
import MainPage from './main/MainPage';

const DATA_SYNC_INTERVAL_MS = 15000;

// MainPage (and every page it directly imports) is loaded with the shell so a
// menu click swaps URL and page together with no lazy-chunk wait.
if (typeof window !== 'undefined') {
  const ignore = () => {};
  import('./map/MapView').then((m) => m.preloadGoogleMaps()).catch(ignore);
  import('./map/ObjectsMapLayer').catch(ignore);
  import('./map/HistoryMapLayer').catch(ignore);
  import('./pages/geofence/GeofenceMapLayer').catch(ignore);
  import('./pages/objects').catch(ignore);
  import('./statuscard').catch(ignore);
}

// Display the page without waiting for network idle or vehicle data.
const Page = ({ path }) => (
  <RouteGate>
    <MainPage routePath={path} />
  </RouteGate>
);

// HTTP fallback synchronisation only for the Objects page.
const MAP_POLL_ROUTES = new Set(['/objects']);

const SilentDataSync = () => {
  const dispatch = useDispatch();
  const store = useStore();
  const { pathname } = useLocation();

  const authenticated = useSelector(
    (state) => Boolean(state.session?.user?.id)
  );

  const timerRef = useRef(null);
  const inFlightRef = useRef(false);
  const controllerRef = useRef(null);

  useEffect(() => {
    const shouldSync =
      authenticated && MAP_POLL_ROUTES.has(pathname);

    if (!shouldSync) {
      if (controllerRef.current) {
        controllerRef.current.abort();
        controllerRef.current = null;
      }

      return undefined;
    }

    const controller = new AbortController();
    controllerRef.current = controller;

    let active = true;

    const syncSilently = async () => {
      if (
        !active ||
        controller.signal.aborted ||
        inFlightRef.current ||
        document.hidden ||
        !navigator.onLine
      ) {
        return;
      }

      // WebSocket remains the primary live GPS connection.
      if (store.getState().session?.socketConnected === true) {
        return;
      }

      inFlightRef.current = true;

      try {
        const [devicesResponse, positionsResponse] = await Promise.all([
          fetch('/api/devices', {
            credentials: 'include',
            cache: 'no-store',
            signal: controller.signal,
          }),
          fetch('/api/positions', {
            credentials: 'include',
            cache: 'no-store',
            signal: controller.signal,
          }),
        ]);

        if (!active || controller.signal.aborted) return;

        const [devices, positions] = await Promise.all([
          devicesResponse.ok ? devicesResponse.json() : null,
          positionsResponse.ok ? positionsResponse.json() : null,
        ]);

        if (!active || controller.signal.aborted) return;

        if (
          Array.isArray(devices) &&
          typeof devicesActions.refresh === 'function'
        ) {
          dispatch(devicesActions.refresh(devices));
        }

        if (
          Array.isArray(positions) &&
          typeof positionsActions.refresh === 'function'
        ) {
          dispatch(positionsActions.refresh(positions));
        }
      } catch (error) {
        if (error?.name !== 'AbortError' && !controller.signal.aborted) {
          // The next scheduled synchronisation can retry.
        }
      } finally {
        inFlightRef.current = false;
      }
    };

    syncSilently();

    timerRef.current = window.setInterval(
      syncSilently,
      DATA_SYNC_INTERVAL_MS
    );

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        syncSilently();
      }
    };

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange
    );

    return () => {
      active = false;

      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }

      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
      );

      controller.abort();

      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [authenticated, pathname, dispatch, store]);

  return null;
};

const PUBLIC_PATHS = new Set([
  '/login',
  '/forgot-password',
  '/reset-password',
]);

const AppGate = ({ children }) => {
  const { pathname } = useLocation();

  const initialized = useSelector(
    (state) => Boolean(state.session?.initialized)
  );

  return (
    <TrackLinkAppLoader
      ready={PUBLIC_PATHS.has(pathname) || initialized}
    >
      {children}
    </TrackLinkAppLoader>
  );
};

// Canonical application pages.
const APP_PAGES = [
  '/home',
  '/objects',
  '/languages',
  '/alerts',
  '/notifications',
  '/history',
  '/geofences',
  '/reports',
  '/groups',
  '/drivers',
  '/media',
  '/maintenances',
  '/admin',
  '/clients',
  '/commands',
  '/ports',
  '/channels',
  '/logs',
  '/server',
];

// Legacy URL redirects.
const ROUTE_ALIASES = {
  '/map': '/objects',
  '/vehicles': '/objects',
  '/language': '/languages',
  '/notification': '/notifications',
  '/geofence': '/geofences',
  '/report': '/reports',
  '/group': '/groups',
  '/driver': '/drivers',
  '/cameras': '/media',
  '/camera': '/media',
  '/maintenance': '/maintenances',
  '/command': '/commands',
  '/send-command': '/commands',
  '/settings': '/server',
  '/settings/server': '/server',
};

const App = () => (
  <AppGate>
    <PreloadController />
    <SocketController />
    <AlertToastHost />
    <SilentDataSync />

    <Routes>
      {/* Public pages */}
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/forgot-password"
        element={<ForgotPassword />}
      />

      <Route
        path="/reset-password"
        element={<ForgotPassword />}
      />

      {/* Authenticated application */}
      <Route
        element={
          <ProtectedRoute>
            <AppNavigation />
          </ProtectedRoute>
        }
      >
        {/* Canonical pages */}
        {APP_PAGES.map((path) => (
          <Route
            key={path}
            path={path}
            element={<Page path={path} />}
          />
        ))}

        {/* Legacy URL redirects */}
        {Object.entries(ROUTE_ALIASES).map(([alias, destination]) => (
          <Route
            key={alias}
            path={alias}
            element={<Navigate to={destination} replace />}
          />
        ))}

        {/* Default destinations */}
        <Route
          path="/"
          element={<Navigate to="/home" replace />}
        />

        <Route
          path="*"
          element={<Navigate to="/home" replace />}
        />
      </Route>
    </Routes>
  </AppGate>
);

export default App;
