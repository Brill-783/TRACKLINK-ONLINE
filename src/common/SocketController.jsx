import { useEffect, useRef } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { sessionActions, positionsActions, devicesActions } from '../store';

const DEV = Boolean(import.meta.env?.DEV);
const LOGOUT_CODE = 4000;
const INITIAL_RETRY_DELAY = 800;
const MAX_RETRY_DELAY = 30000;

// Live messages are collected and sent to the store at most this often, instead of
// re-rendering the whole app for every single message.
const FLUSH_MS = 300;
const FLUSH_NOW_AT = 500;

const buildSocketUrl = () => {
  // Browser connects to Vite, which proxies the socket to production.
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/api/socket`;
};

const readDevices = (state) => {
  const items = state?.devices?.items;
  if (Array.isArray(items)) return items;
  return items ? Object.values(items) : [];
};

const useWebSocketPositions = () => {
  const dispatch = useDispatch();
  const store = useStore();

  const authenticated = useSelector((state) => Boolean(state.session?.user));

  const socketRef = useRef(null);
  const reconnectRef = useRef(null);
  const retryDelayRef = useRef(INITIAL_RETRY_DELAY);

  useEffect(() => {
    let active = true;

    // Live data waiting to be sent to the store.
    const positionBuffer = [];
    const deviceBuffer = new Map();
    let flushTimer = null;

    const flush = () => {
      if (flushTimer !== null) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      if (!active) return;

      // Devices first, so positions always find their device.
      if (deviceBuffer.size) {
        const updates = Array.from(deviceBuffer.values());
        deviceBuffer.clear();

        // A socket message only carries the devices that changed. Merge them into the
        // existing store entries via devicesActions.update so a partial update can never
        // replace the full list. If the full list is not in the store yet, skip rather than risk it.
        const current = readDevices(store.getState());
        if (current.length && typeof devicesActions.update === 'function') {
          dispatch(devicesActions.update(updates));
        }
      }

      if (positionBuffer.length) {
        dispatch(positionsActions.update(positionBuffer.splice(0)));
      }
    };

    const queueFlush = () => {
      if (positionBuffer.length >= FLUSH_NOW_AT) {
        flush();
        return;
      }
      if (flushTimer === null) {
        flushTimer = setTimeout(flush, FLUSH_MS);
      }
    };

    const setConnected = (connected) => {
      dispatch(sessionActions.updateSocket(connected));
    };

    const clearReconnectTimer = () => {
      if (reconnectRef.current) {
        clearTimeout(reconnectRef.current);
        reconnectRef.current = null;
      }
    };

    function scheduleReconnect() {
      if (!active || !authenticated || reconnectRef.current) return;

      const delay = retryDelayRef.current;

      reconnectRef.current = setTimeout(() => {
        reconnectRef.current = null;

        retryDelayRef.current = Math.min(retryDelayRef.current * 1.5, MAX_RETRY_DELAY);

        connect();
      }, delay);
    }

    function connect() {
      if (!active || !authenticated || !navigator.onLine) return;

      const existing = socketRef.current;

      if (
        existing &&
        (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }

      clearReconnectTimer();

      const wsUrl = buildSocketUrl();

      let socket;

      try {
        if (DEV) console.info('TrackLink: Connecting live GPS:', wsUrl);

        socket = new WebSocket(wsUrl);
        socketRef.current = socket;
      } catch (error) {
        console.error('TrackLink: WebSocket connection failed', error);

        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        if (!active || socketRef.current !== socket) {
          socket.close();
          return;
        }

        retryDelayRef.current = INITIAL_RETRY_DELAY;
        setConnected(true);

        if (DEV) console.info('TrackLink: Live GPS socket connected');
      };

      socket.onmessage = (event) => {
        if (!active || socketRef.current !== socket) return;

        try {
          const message = JSON.parse(event.data);

          if (Array.isArray(message?.positions)) {
            for (let i = 0; i < message.positions.length; i += 1) {
              positionBuffer.push(message.positions[i]);
            }
          } else if (message?.position) {
            positionBuffer.push(message.position);
          }

          if (Array.isArray(message?.devices)) {
            message.devices.forEach((device) => {
              if (device && device.id != null) {
                deviceBuffer.set(device.id, { ...deviceBuffer.get(device.id), ...device });
              }
            });
          }

          if (positionBuffer.length || deviceBuffer.size) queueFlush();
        } catch (error) {
          console.error('TrackLink: Invalid WebSocket message', error);
        }
      };

      socket.onclose = (event) => {
        if (socketRef.current !== socket) return;

        socketRef.current = null;

        if (!active) return;

        setConnected(false);

        if (event.code !== LOGOUT_CODE) {
          console.warn('TrackLink: Live GPS connection closed', event.code, event.reason || '');

          scheduleReconnect();
        }
      };

      socket.onerror = () => {
        if (!active || socketRef.current !== socket) return;

        console.warn('TrackLink: Live GPS connection error', wsUrl);

        if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
          socket.close();
        } else {
          scheduleReconnect();
        }
      };
    }

    const handleOnline = () => {
      if (!active || !authenticated) return;

      clearReconnectTimer();
      retryDelayRef.current = INITIAL_RETRY_DELAY;

      connect();
    };

    const handleOffline = () => {
      clearReconnectTimer();

      if (socketRef.current) {
        socketRef.current.close();
      }

      setConnected(false);
    };

    if (!authenticated) {
      clearReconnectTimer();

      if (socketRef.current) {
        const socket = socketRef.current;

        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;

        socket.close();
        socketRef.current = null;
      }

      retryDelayRef.current = INITIAL_RETRY_DELAY;
      setConnected(false);

      return undefined;
    }

    const handleVisible = () => {
      if (!document.hidden) handleOnline();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisible);

    connect();

    return () => {
      active = false;

      if (flushTimer !== null) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      positionBuffer.length = 0;
      deviceBuffer.clear();

      clearReconnectTimer();

      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisible);

      if (socketRef.current) {
        const socket = socketRef.current;

        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;

        socket.close();
        socketRef.current = null;
      }

      setConnected(false);
    };
  }, [authenticated, dispatch, store]);
};

const SocketController = () => {
  useWebSocketPositions();
  return null;
};

export default SocketController;