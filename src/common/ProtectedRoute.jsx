
import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import Loader from '../loader/AppLoader';
import { sessionActions } from '../store';
import { loadInitialData } from '../common/initialData';
import { isAdminUser } from './useNavigationData';

const SESSION_CACHE_KEY = 'tl_cached_user';
const SESSION_TIMEOUT_MS = 8000;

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

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const cachedUser = readCachedUser();

    // Restore the last known user while checking the server session.
    if (cachedUser) {
      dispatch(sessionActions.updateUser(cachedUser));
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