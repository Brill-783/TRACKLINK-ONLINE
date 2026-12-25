import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import Loader from '../loader/AppLoader';
import { sessionActions } from '../store';
import { loadInitialData } from '../common/initialData';
import { SESSION_CACHE_KEY } from '../clients/clientUtils';
import { isAdminUser } from './useNavigationData';

const SESSION_TIMEOUT_MS = 8000;

const writeCachedUser = (user) => {
  try {
    if (user && user.id) {
      localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_CACHE_KEY);
    }
  } catch {}
};

const validateCachedUser = () => {
  try {
    const raw = localStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.id) {
      return parsed;
    }
    writeCachedUser(null);
    return null;
  } catch {
    writeCachedUser(null);
    return null;
  }
};

const runInitialData = (dispatch, userId) => {
  try {
    return Promise.resolve(loadInitialData(dispatch, userId)).catch(() => {});
  } catch {
    return Promise.resolve();
  }
};

const ConnectionErrorScreen = ({ message, onRetry }) => (
  <div
    role="alert"
    style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      background: '#F5F8FA',
      fontFamily: 'var(--tl-font-sans, Inter, Roboto, Arial, sans-serif)',
    }}
  >
    <div
      style={{
        width: '100%',
        maxWidth: 400,
        background: '#FFFFFF',
        border: '1px solid #DDE3E8',
        borderRadius: 14,
        padding: 28,
        textAlign: 'center',
        boxShadow: '0 8px 24px rgba(32, 43, 56, 0.06)',
      }}
    >
      <h2
        style={{
          margin: '0 0 10px',
          fontSize: 20,
          fontWeight: 600,
          color: '#202B38',
        }}
      >
        Unable to verify session
      </h2>
      <p
        style={{
          margin: '0 0 20px',
          fontSize: 14,
          lineHeight: 1.5,
          color: '#64748B',
        }}
      >
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        style={{
          border: 0,
          borderRadius: 8,
          padding: '11px 24px',
          background: '#20AAB2',
          color: '#FFFFFF',
          fontSize: 14,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        Try again
      </button>
    </div>
  </div>
);

const ProtectedRoute = ({ children, requireAdmin = false }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.session || {}, shallowEqual);
  const [status, setStatus] = useState('checking');
  const [errorMessage, setErrorMessage] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    validateCachedUser();

    setStatus('checking');
    setErrorMessage('');

    const timeoutId = setTimeout(() => controller.abort(), SESSION_TIMEOUT_MS);

    const checkSession = async () => {
      try {
        const response = await fetch('/api/session', {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });

        if (!active) return;

        if (response.ok) {
          let serverUser = null;
          try {
            serverUser = await response.json();
          } catch {
            serverUser = null;
          }

          if (!active) return;

          if (serverUser && typeof serverUser === 'object' && serverUser.id) {
            writeCachedUser(serverUser);
            dispatch(sessionActions.updateUser(serverUser));
            setStatus('verified');
            runInitialData(dispatch, serverUser.id);
          } else {
            writeCachedUser(null);
            dispatch(sessionActions.updateUser(null));
            setStatus('invalid');
          }
        } else if (response.status === 401 || response.status === 403 || response.status === 404) {
          writeCachedUser(null);
          dispatch(sessionActions.updateUser(null));
          setStatus('invalid');
        } else {
          dispatch(sessionActions.updateUser(null));
          setErrorMessage('The TrackLink server is temporarily unavailable. Please try again in a moment.');
          setStatus('error');
        }
      } catch (error) {
        if (!active) return;
        dispatch(sessionActions.updateUser(null));
        setErrorMessage(
          error?.name === 'AbortError'
            ? 'Checking your session took too long. Please check your connection and try again.'
            : 'Cannot reach the TrackLink server. Please check your connection and try again.',
        );
        setStatus('error');
      } finally {
        clearTimeout(timeoutId);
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
  }, [dispatch, attempt]);

  if (status === 'checking') return <Loader />;
  if (status === 'error') {
    return (
      <ConnectionErrorScreen
        message={errorMessage}
        onRetry={() => setAttempt((prev) => prev + 1)}
      />
    );
  }
  if (status === 'invalid' || !user?.id) return <Navigate to="/login" replace />;
  if (requireAdmin && !isAdminUser(user)) return <Navigate to="/home" replace />;

  return children;
};

export default ProtectedRoute;
