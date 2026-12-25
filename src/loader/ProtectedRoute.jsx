
import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import Loader from '../loader/AppLoader';
import { TrackLinkSplash } from '../brand';
import { SPLASH_MS } from '../brand/TrackLinkLoader';
import { sessionActions } from '../store';
import { loadInitialData } from '../common/initialData';
import { isAdminUser } from './useNavigationData';

const SESSION_CACHE_KEY = 'tl_cached_user';
const SESSION_TIMEOUT_MS = 8000;
const LOGIN_SPLASH_MS = SPLASH_MS; // wordmark shown right after signing in

const readCachedUser = () => {
  try {
    const raw = localStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);

    return parsed && parsed.id ? parsed : null;
  } catch {
    return null;
  }
};

const writeCachedUser = (user) => {
  try {
    if (user && user.id) {
      localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_CACHE_KEY);
    }
  } catch {
    // Storage may be unavailable. Authentication still uses the server session.
  }
};

const ProtectedRoute = ({ children, requireAdmin = false }) => {
  const dispatch = useDispatch();

  const { user, initialized } = useSelector(
    (state) => state.session || {},
    shallowEqual
  );

  // Signed in a moment ago (user is already in the store, nothing cached yet): show the
  // wordmark first, like the first page load, then the shell skeleton.
  const [freshLogin] = useState(() => !readCachedUser() && Boolean(user?.id));
  const [splashDone, setSplashDone] = useState(!freshLogin);

  useEffect(() => {
    if (splashDone) return undefined;
    const t = setTimeout(() => setSplashDone(true), LOGIN_SPLASH_MS);
    return () => clearTimeout(t);
  }, [splashDone]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const cachedUser = readCachedUser();

    // Restore the last known user while checking the server session.
    if (cachedUser) {
      dispatch(sessionActions.updateUser(cachedUser));
      // Start the data download NOW, in parallel with the session check.
      loadInitialData(dispatch, cachedUser.id);
    }

    const timeoutId = setTimeout(() => {
      controller.abort();
    }, SESSION_TIMEOUT_MS);

    const checkSession = async () => {
      let authedId = cachedUser?.id ?? null;
      try {
        const response = await fetch('/api/session', {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
          },
        });

        if (!active) return;

        if (response.ok) {
          const serverUser = await response.json();

          if (!active) return;

          if (serverUser && serverUser.id) {
            authedId = serverUser.id;
            writeCachedUser(serverUser);
            dispatch(sessionActions.updateUser(serverUser));
          } else {
            writeCachedUser(null);
            dispatch(sessionActions.updateUser(null));
          }
        } else if (
          response.status === 401 ||
          response.status === 403 ||
          response.status === 404
        ) {
          // The server has confirmed that this session is not valid.
          authedId = null;
          writeCachedUser(null);
          dispatch(sessionActions.updateUser(null));
        } else if (!cachedUser) {
          // For other server errors, do not invent an authenticated user.
          dispatch(sessionActions.updateUser(null));
        }
      } catch (error) {
        if (!active) return;

        if (error?.name !== 'AbortError' && !cachedUser) {
          dispatch(sessionActions.updateUser(null));
        }

        // If the server is temporarily unreachable, retain an existing
        // cached user rather than unnecessarily logging the user out.
      } finally {
        clearTimeout(timeoutId);

        // Load the first data BEFORE the skeleton goes away, so the page that
        // replaces it is already complete and nothing starts loading after it.
        if (active && authedId) {
          try {
            await loadInitialData(dispatch, authedId);
          } catch {
            // Never block the app on the first data.
          }
        }

        if (active) {
          dispatch(sessionActions.setInitialized(true));
        }
      }
    };

    checkSession();

    return () => {
      active = false;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [dispatch]);

  // The data keeps loading underneath while the wordmark shows.
  if (!splashDone) {
    return <TrackLinkSplash />;
  }

  if (!initialized) {
    return <Loader />;
  }

  if (!user?.id) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && !isAdminUser(user)) {
    return <Navigate to="/home" replace />;
  }

  return children;
};

export default ProtectedRoute;