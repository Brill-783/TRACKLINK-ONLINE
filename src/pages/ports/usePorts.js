import { useCallback, useEffect, useState } from 'react';
import {
  API_URL,
  DEFAULT_PROTOCOL_PORTS,
  SERVER_STATUS_URL,
  fromApi,
  parseList,
  readSavedPorts,
  toApi,
  writeSavedPorts,
} from './portApi';
import { sortPorts } from './portUtils';

const JSON_HEADERS = { Accept: 'application/json' };

const buildInitialPorts = () => {
  const saved = readSavedPorts();
  const base = DEFAULT_PROTOCOL_PORTS.map((item) => ({
    ...item,
    active: item.active !== false,
    extra: Array.isArray(item.extra) ? item.extra : [],
    childPorts: Array.isArray(item.childPorts) ? item.childPorts : [],
    allowInvalidCoordinates: Boolean(item.allowInvalidCoordinates),
  }));

  if (!Array.isArray(saved) || saved.length === 0) {
    return sortPorts(base, 'port', 'asc');
  }

  const byPort = new Map(base.map((item) => [Number(item.port), item]));
  for (let i = 0; i < saved.length; i += 1) {
    const item = saved[i];
    const portNum = Number(item.port);
    const existing = byPort.get(portNum);
    if (existing) {
      byPort.set(portNum, {
        ...existing,
        ...item,
        id: existing.id ?? item.id,
      });
    } else if (portNum > 0) {
      byPort.set(portNum, {
        ...item,
        id: item.id ?? `custom-${portNum}-${i}`,
      });
    }
  }

  return sortPorts(Array.from(byPort.values()), 'port', 'asc');
};

const INITIAL_PORTS = buildInitialPorts();

const backgroundSync = (url, method, body) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  fetch(url, {
    method,
    credentials: 'include',
    signal: controller.signal,
    headers: { ...JSON_HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
    .catch(() => {})
    .finally(() => clearTimeout(timer));
};

export default function usePorts() {
  const [ports, setPorts] = useState(INITIAL_PORTS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [unavailable, setUnavailable] = useState(false);

  const load = useCallback(async ({ showLoader = false } = {}) => {
    if (showLoader) setLoading(true);
    setError('');
    setUnavailable(false);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);

    try {
      const serverResp = await fetch(SERVER_STATUS_URL, {
        credentials: 'include',
        headers: JSON_HEADERS,
        signal: controller.signal,
      });

      if (serverResp.ok) {
        const serverData = await serverResp.json();
        const serverPorts = parseList(serverData);
        if (serverPorts && serverPorts.length > 0) {
          setPorts((prev) => {
            const byPort = new Map(prev.map((item) => [Number(item.port), item]));
            for (const sp of serverPorts) {
              const pNum = Number(sp.port);
              if (pNum > 0) {
                const cur = byPort.get(pNum);
                byPort.set(pNum, cur ? { ...cur, ...sp, id: cur.id ?? sp.id } : sp);
              }
            }
            const merged = sortPorts(Array.from(byPort.values()), 'port', 'asc');
            writeSavedPorts(merged);
            return merged;
          });
        }
      }
      return true;
    } catch {
      return true;
    } finally {
      clearTimeout(timer);
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      load({ showLoader: false });
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const save = useCallback(async (payload, id) => {
    const isEditing = id != null && id !== '';
    const normalized = fromApi({
      ...payload,
      id: isEditing ? id : payload.id ?? `port-${payload.port}-${Date.now()}`,
    });

    setPorts((prev) => {
      const current = [...prev];
      let nextList;

      if (isEditing) {
        const idx = current.findIndex((p) => String(p.id) === String(id));
        if (idx !== -1) {
          current[idx] = { ...current[idx], ...normalized, id: current[idx].id };
          nextList = sortPorts(current, 'port', 'asc');
        }
      }

      if (!nextList) {
        const samePortIdx = current.findIndex(
          (p) => Number(p.port) === Number(normalized.port)
        );
        if (samePortIdx !== -1) {
          current[samePortIdx] = { ...current[samePortIdx], ...normalized };
          nextList = sortPorts(current, 'port', 'asc');
        } else {
          nextList = sortPorts([...current, normalized], 'port', 'asc');
        }
      }

      writeSavedPorts(nextList);
      return nextList;
    });

    backgroundSync(
      isEditing ? `${API_URL}/${encodeURIComponent(id)}` : API_URL,
      isEditing ? 'PUT' : 'POST',
      { ...(isEditing ? { id } : {}), ...toApi(normalized) }
    );

    return true;
  }, []);

  return { ports, loading, error, unavailable, reload: load, save };
}