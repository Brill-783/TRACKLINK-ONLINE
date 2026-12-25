import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CLOCK_TICK_MS,
  DEVICES_REFRESH_MS,
  DEVICE_CONCURRENCY,
  LOGINS_OVERLAP_MS,
  LOGINS_POLL_MS,
  LOGINS_QUICK_DAYS,
  LOGIN_CACHE_KEY,
  LOGIN_HISTORY_SLICES,
  PRE_ADMIN_UNITS_KEY,
  USERS_REFRESH_MS,
  changeUnitLinks,
  directoryCache,
  fetchOrThrow,
  fetchUnits,
  isSessionAlive,
  jsonRequest,
  mergeUsers,
  parseDate,
  readLoginCache,
  runPool,
  sameDevices,
  toUnitList,
  withPreAdminUnits,
} from './clientUtils';
import { forceLogout } from './clientSession';

export default function useClientsData(currentUser, notify) {
  const ownerId = currentUser?.id ?? null;
  const isSuperAdmin = Boolean(currentUser?.administrator);
  const canSeeAllGroups = isSuperAdmin || Boolean(currentUser?.userLimit);

  const [initial] = useState(() => ({
    directory: directoryCache.ownerId === ownerId ? directoryCache : { users: [], userDevices: {}, allDevices: null, groups: [] },
    logins: readLoginCache(ownerId),
  }));
  const [users, setUsers] = useState(initial.directory.users);
  const [userDevices, setUserDevices] = useState(initial.directory.userDevices);
  const [allDevices, setAllDevices] = useState(initial.directory.allDevices);
  const [groups, setGroups] = useState(initial.directory.groups);
  const [lastLogins, setLastLogins] = useState(initial.logins.logins);
  const [loginsChecked, setLoginsChecked] = useState(initial.logins.historyDone);
  const [loading, setLoading] = useState(!initial.directory.users.length);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const usersRef = useRef(users);
  usersRef.current = users;
  const loginsRef = useRef(lastLogins);
  loginsRef.current = lastLogins;
  const loginPollRef = useRef(initial.logins.polledAt);
  const loginHistoryRef = useRef(initial.logins.historyDone);
  const unitJobsRef = useRef(new Map());
  const syncAttemptsRef = useRef(new Set());

  useEffect(() => {
    Object.assign(directoryCache, { ownerId, users, userDevices, allDevices, groups });
  }, [ownerId, users, userDevices, allDevices, groups]);

  // The navigation badge follows every add / delete / refresh made on this page.
  useEffect(() => {
    if (loading && !users.length) return;
    window.dispatchEvent(new CustomEvent('tracklink:usersCount', { detail: { count: users.length } }));
  }, [users.length, loading]);


  const fetchUsers = useCallback(async (isBackground = false) => {
    if (isBackground && document.hidden) return;
    if (!isBackground && !usersRef.current.length) setLoading(true);

    try {
      const usersRes = await fetchOrThrow('/api/users');
      const usersData = await usersRes.json();
      const list = Array.isArray(usersData) ? usersData : Object.values(usersData || {});
      setUsers((previous) => mergeUsers(previous, list));
    } catch (error) {
      if (error?.status === 401) {
        if (!(await isSessionAlive())) forceLogout();
        return;
      }
      if (!isBackground) {
        notify(error?.message || 'Failed to load users.', 'error');
      }
    } finally {
      if (!isBackground) setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchUsers(false);
    const pollInterval = setInterval(() => fetchUsers(true), USERS_REFRESH_MS);
    return () => clearInterval(pollInterval);
  }, [fetchUsers]);

  const userIdsKey = useMemo(() => users.map((u) => u.id).sort((a, b) => a - b).join(','), [users]);

  useEffect(() => {
    if (!userIdsKey) return undefined;
    let active = true;
    let flushTimer = null;
    let pending = {};
    const controller = new AbortController();
    const ids = userIdsKey.split(',');
    const options = { credentials: 'include', signal: controller.signal };

    const flush = () => {
      clearTimeout(flushTimer);
      flushTimer = null;
      const batch = pending;
      pending = {};
      if (!active) return;
      setUserDevices((prev) => {
        let next = null;
        Object.entries(batch).forEach(([id, list]) => {
          if (!sameDevices(prev[id], list)) {
            next = next || { ...prev };
            next[id] = list;
          }
        });
        return next || prev;
      });
    };

    const loadGroups = async () => {
      // Admins / managers must ask for ?all=true, otherwise the server only returns the
      // groups linked to their own account and every other unit shows as "Group #12".
      const urls = canSeeAllGroups ? ['/api/groups?all=true', '/api/groups'] : ['/api/groups'];
      const found = new Map();
      for (const url of urls) {
        try {
          const res = await fetch(url, options);
          if (!res.ok) continue;
          const data = await res.json();
          if (Array.isArray(data)) data.forEach((g) => found.set(g.id, g));
        } catch (error) {
          if (error?.name === 'AbortError') return;
        }
      }
      if (!active || !found.size) return;
      const list = Array.from(found.values()).map((g) => ({ id: g.id, name: String(g.name || '').trim() || `Group #${g.id}` }));
      setGroups((prev) => (JSON.stringify(prev) === JSON.stringify(list) ? prev : list));
    };

    const loadAllUnits = async () => {
      if (!isSuperAdmin) return;
      const res = await fetch('/api/devices?all=true&excludeAttributes=true', options);
      if (!res.ok) return;
      const data = await res.json();
      if (!active || !Array.isArray(data)) return;
      const list = toUnitList(data);
      setAllDevices((prev) => (sameDevices(prev, list) ? prev : list));
    };

    const loadUserUnits = (id) => async () => {
      const res = await fetch(`/api/devices?userId=${id}&excludeAttributes=true`, options);
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data)) return;
      pending[id] = toUnitList(data);
      if (!flushTimer) flushTimer = setTimeout(flush, 120);
    };

    const loadDevices = async () => {
      await runPool([loadGroups, loadAllUnits, ...ids.map(loadUserUnits)], DEVICE_CONCURRENCY, (task) => task());
      if (active) flush();
    };

    const firstTimer = setTimeout(loadDevices, 500); // units fill silently, do not hold page skeleton
    const timer = setInterval(() => {
      if (!document.hidden) loadDevices();
    }, DEVICES_REFRESH_MS);
    return () => {
      active = false;
      controller.abort();
      clearTimeout(firstTimer);
      clearInterval(timer);
      clearTimeout(flushTimer);
    };
  }, [userIdsKey, isSuperAdmin, canSeeAllGroups]);

  useEffect(() => {
    let active = true;
    let timer = null;
    let running = false;
    let filterByType = true;

    const mergeLogins = (actions) => {
      const found = {};
      actions.forEach((action) => {
        if (String(action.actionType || '').toLowerCase() !== 'login') return;
        const time = parseDate(action.actionTime);
        if (time && (!found[action.userId] || time > found[action.userId])) {
          found[action.userId] = time;
        }
      });
      let next = null;
      Object.entries(found).forEach(([id, time]) => {
        if (!loginsRef.current[id] || time > loginsRef.current[id]) {
          next = next || { ...loginsRef.current };
          next[id] = time;
        }
      });
      if (next) {
        loginsRef.current = next;
        setLastLogins(next);
      }
    };

    const saveCache = () => {
      try {
        window.localStorage.setItem(
          LOGIN_CACHE_KEY,
          JSON.stringify({
            ownerId,
            logins: loginsRef.current,
            polledAt: loginPollRef.current,
            historyDone: loginHistoryRef.current,
          }),
        );
      } catch {}
    };

    const fetchActions = async (from, to) => {
      const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
      const typed = filterByType;
      if (typed) query.set('actionType', 'login');
      const options = { headers: { Accept: 'application/json' }, credentials: 'include', cache: 'no-store' };
      let res = await fetch(`/api/audit?${query}`, options);
      if (!res.ok && typed) {
        filterByType = false;
        query.delete('actionType');
        res = await fetch(`/api/audit?${query}`, options);
      }
      if (!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data) ? data : null;
    };

    const poll = async () => {
      if (running || !active) return;
      running = true;
      const startedAt = Date.now();
      setNowMs(startedAt);
      try {
        const from = new Date(loginPollRef.current
          ? Math.max(0, loginPollRef.current - LOGINS_OVERLAP_MS)
          : startedAt - LOGINS_QUICK_DAYS * 86400000);
        const actions = await fetchActions(from, new Date(startedAt + 86400000));
        if (actions && active) {
          mergeLogins(actions);
          loginPollRef.current = startedAt;
          saveCache();
        }
      } catch {} finally {
        running = false;
      }
    };

    const backfill = async () => {
      if (loginHistoryRef.current) return;
      try {
        const now = Date.now();
        for (const [newest, oldest] of LOGIN_HISTORY_SLICES) {
          const to = new Date(now - (newest || -1) * 86400000);
          const actions = await fetchActions(new Date(now - oldest * 86400000), to);
          if (!active || !actions) return;
          mergeLogins(actions);
          const list = usersRef.current;
          if (list.length && list.every((u) => loginsRef.current[u.id])) break;
        }
        loginHistoryRef.current = true;
        saveCache();
      } catch {} finally {
        if (active) setLoginsChecked(true);
      }
    };

    const onVisible = () => {
      if (!document.hidden) poll();
    };

    const startTimer = setTimeout(() => { poll(); backfill(); }, 900); // audit fills silently
    timer = setInterval(() => {
      if (!document.hidden) poll();
    }, LOGINS_POLL_MS);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    window.addEventListener('online', onVisible);

    return () => {
      active = false;
      clearTimeout(startTimer);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('online', onVisible);
      saveCache();
    };
  }, [ownerId]);

  const queueUnitJob = useCallback((userId, job) => {
    const previous = unitJobsRef.current.get(userId) || Promise.resolve();
    const next = previous.catch(() => {}).then(job);
    unitJobsRef.current.set(userId, next);
    return next;
  }, []);

  const grantAllUnits = useCallback((user) => queueUnitJob(user.id, async () => {
    const usersRes = await fetchOrThrow('/api/users');
    const latest = (await usersRes.json()).find((u) => u.id === user.id);
    if (!latest?.administrator) return;
    const [all, linked] = await Promise.all([fetchUnits('all=true'), fetchUnits(`userId=${user.id}`)]);
    const linkedIds = new Set(linked.map((d) => d.id));
    const missing = all.map((d) => d.id).filter((id) => !linkedIds.has(id));
    if (missing.length) {
      if (!latest.attributes?.[PRE_ADMIN_UNITS_KEY]) {
        const attributes = withPreAdminUnits(latest.attributes || {}, [...linkedIds]);
        if (attributes[PRE_ADMIN_UNITS_KEY]) {
          await fetchOrThrow(`/api/users/${user.id}`, jsonRequest('PUT', { ...latest, attributes }));
          setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, attributes } : u)));
        }
      }
      await changeUnitLinks('POST', user.id, missing);
    }
    setUserDevices((prev) => ({ ...prev, [user.id]: all }));
  }), [queueUnitJob]);

  useEffect(() => {
    if (!isSuperAdmin || !allDevices?.length) return;
    users.forEach((user) => {
      const linked = userDevices[user.id];
      if (!user.administrator || user.disabled || !linked) return;
      const linkedIds = new Set(linked.map((d) => d.id));
      const missing = allDevices.filter((d) => !linkedIds.has(d.id)).map((d) => d.id);
      const attempt = `${user.id}:${missing.join(',')}`;
      if (!missing.length || syncAttemptsRef.current.has(attempt)) return;
      syncAttemptsRef.current.add(attempt);
      grantAllUnits(user).catch((error) => console.warn('Could not link units to administrator', user.id, error));
    });
  }, [isSuperAdmin, users, userDevices, allDevices, grantAllUnits]);

  const deviceMap = useMemo(() => {
    if (!isSuperAdmin || !allDevices) return userDevices;
    const next = { ...userDevices };
    users.forEach((user) => {
      if (user.administrator) next[user.id] = allDevices;
    });
    return next;
  }, [isSuperAdmin, allDevices, userDevices, users]);

  const availableUnits = useMemo(() => {
    if (allDevices?.length) return allDevices;
    return Array.from(
      Object.values(userDevices).reduce((acc, list) => {
        (list || []).forEach((d) => acc.set(d.id, d));
        return acc;
      }, new Map()).values(),
    );
  }, [allDevices, userDevices]);

  const groupedUnitsTree = useMemo(() => {
    const bucketMap = new Map();
    groups.forEach((g) => {
      const key = String(g.id);
      if (!bucketMap.has(key)) {
        bucketMap.set(key, { key, name: g.name || `Group #${g.id}`, devices: [] });
      }
    });
    const ungroupedBucket = { key: 'ungrouped', name: 'UNGROUPED', devices: [] };
    availableUnits.forEach((unit) => {
      const rawGroupId = unit.groupId;
      if (rawGroupId !== null && rawGroupId !== undefined && String(rawGroupId) !== '') {
        const key = String(rawGroupId);
        if (!bucketMap.has(key)) {
          bucketMap.set(key, { key, name: `Group #${rawGroupId}`, devices: [] });
        }
        bucketMap.get(key).devices.push(unit);
      } else {
        ungroupedBucket.devices.push(unit);
      }
    });
    const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true, sensitivity: 'base' });
    const list = Array.from(bucketMap.values()).sort(byName);
    list.forEach((bucket) => bucket.devices.sort(byName));
    ungroupedBucket.devices.sort(byName);
    if (ungroupedBucket.devices.length > 0) list.push(ungroupedBucket);
    return list;
  }, [groups, availableUnits]);

  return {
    ownerId,
    users,
    setUsers,
    userDevices,
    setUserDevices,
    deviceMap,
    availableUnits,
    groupedUnitsTree,
    lastLogins,
    loginsChecked,
    loading,
    nowMs,
    usersRef,
    fetchUsers,
    queueUnitJob,
    grantAllUnits,
  };
}