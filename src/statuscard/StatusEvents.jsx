import { useState, useEffect, useCallback } from 'react';

export const MAX_EVENTS = 50;

const EVENT_COLORS = {
  alarm: '#ef4444',
  sos: '#dc2626',
  powerCut: '#f97316',
  lowBattery: '#f59e0b',
  geofenceEnter: '#10b981',
  geofenceExit: '#3b82f6',
  ignitionOn: '#059669',
  ignitionOff: '#6b7280',
  deviceOverspeed: '#ea580c',
  deviceOnline: '#0ea5e9',
  deviceOffline: '#9ca3af',
  deviceStopped: '#64748b',
  deviceMoving: '#26aeb5',
  commandResult: '#6366f1',
  queuedCommand: '#8b5cf6',
};

export const eventColor = (type) => EVENT_COLORS[type] || '#64748b';

export const eventTime = (event) =>
  event?.eventTime || event?.serverTime || event?.fixTime || event?.time || null;

export const formatEventWhen = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

export const useDeviceEvents = (deviceId, device) => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchEvents = useCallback(async () => {
    if (!deviceId) {
      setEvents([]);
      return;
    }

    setLoading(true);
    try {
      const to = new Date().toISOString();
      const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const params = new URLSearchParams({
        deviceId: String(deviceId),
        from,
        to,
      });

      const response = await fetch(`/api/reports/events?${params.toString()}`, {
        headers: { Accept: 'application/json' },
        credentials: 'include',
      });

      if (!response.ok) {
        setEvents([]);
        return;
      }

      const data = await response.json();
      const list = Array.isArray(data) ? data : [];
      setEvents(list.slice(-MAX_EVENTS).reverse());
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents, device?.lastUpdate]);

  return { events, loading, refresh: fetchEvents };
};
