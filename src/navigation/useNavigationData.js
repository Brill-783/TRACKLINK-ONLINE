import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';

export const isAdminUser = (user) =>
  Boolean(
    user &&
      (user.administrator || user.admin || user.id === 1) &&
      !user.readonly
  );

const cacheKey = (name, userId) => `tl-nav-${name}:${userId ?? 'anon'}`;

const readCache = (name, userId) => {
  try {
    const raw = window.localStorage.getItem(cacheKey(name, userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeCache = (name, userId, value) => {
  try {
    window.localStorage.setItem(cacheKey(name, userId), JSON.stringify(value));
  } catch {
    // Storage may be unavailable.
  }
};

const getJson = async (url, signal) => {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
    signal,
  });

  if (!response.ok) {
    throw new Error(`${url} -> ${response.status}`);
  }

  return response.json();
};

const countOnline = (list) =>
  list.reduce((acc, device) => acc + (device?.status === 'online' ? 1 : 0), 0);

const EMPTY = { total: 0, online: 0 };

export const useDeviceCounts = () => {
  const userId = useSelector((state) => state.session?.user?.id ?? null);
  const items = useSelector((state) => state.devices?.items);

  const live = useMemo(() => {
    const list = Array.isArray(items) ? items : items ? Object.values(items) : [];
    return { total: list.length, online: countOnline(list) };
  }, [items]);

  const [cached, setCached] = useState(() => readCache('devices', userId) ?? EMPTY);

  useEffect(() => {
    setCached(readCache('devices', userId) ?? EMPTY);
  }, [userId]);

  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), 5000);
    return () => window.clearTimeout(timer);
  }, []);

  const trustLive = live.total > 0 && (settled || live.total >= cached.total);

  useEffect(() => {
    if (trustLive) writeCache('devices', userId, { total: live.total, online: live.online });
  }, [trustLive, live.total, live.online, userId]);

  return trustLive ? live : cached;
};

export const useClientCount = ({ enabled, override = null, selfId = null }) => {
  const [count, setCount] = useState(() => (enabled ? readCache('clients', selfId) : null));

  useEffect(() => {
    setCount(enabled ? readCache('clients', selfId) : null);
  }, [enabled, selfId]);

  useEffect(() => {
    if (!enabled || override !== null) return undefined;

    const controller = new AbortController();
    let active = true;
    let lastLoad = 0;

    const apply = (next) => {
      if (!active) return;
      setCount((prev) => (prev === next ? prev : next));
      writeCache('clients', selfId, next);
    };

    const load = async (force = false) => {
      if (!active || document.hidden) return;

      const now = Date.now();
      if (!force && now - lastLoad < 30 * 1000) return;
      lastLoad = now;

      try {
        const data = await getJson('/api/users', controller.signal);
        if (active && Array.isArray(data)) apply(data.length);
      } catch {
        // Keep the last known count.
      }
    };

    const onFocus = () => load();
    const onVisibilityChange = () => {
      if (!document.hidden) load();
    };

    const onCount = (event) => {
      const next = Number(event?.detail?.count);
      if (Number.isFinite(next)) {
        lastLoad = Date.now();
        apply(next);
      }
    };

    const firstTimer = window.setTimeout(() => load(true), 1500);
    const timer = window.setInterval(() => load(), 2 * 60 * 1000);

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('tracklink:usersCount', onCount);

    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(firstTimer);
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('tracklink:usersCount', onCount);
    };
  }, [enabled, override, selfId]);

  return override !== null ? override : count;
};
