import { evaluateLiveStatus } from './deviceStatus';

export const PARKED_RANK = {
  parked: 0,
  idling: 0,
  moving: 1,
  offline: 2,
  expired: 2,
  notConnected: 3,
};

export const getParkedRank = (device, position, nowMs = Date.now()) => {
  const s = evaluateLiveStatus(device, position, nowMs);
  return PARKED_RANK[s.status] ?? 3;
};

export const compareObjectsParkedFirst = (a, b, positions = {}, nowMs = Date.now()) => {
  const devA = a?.device || a;
  const devB = b?.device || b;
  const ra = getParkedRank(devA, positions?.[devA?.id], nowMs);
  const rb = getParkedRank(devB, positions?.[devB?.id], nowMs);
  if (ra !== rb) return ra - rb;
  const na = String(devA?.name || '').toLowerCase();
  const nb = String(devB?.name || '').toLowerCase();
  if (na === nb) return 0;
  return na < nb ? -1 : 1;
};

export const sortObjectsParkedFirst = (devices, positions = {}, nowMs = Date.now()) =>
  [...(devices || [])].sort((x, y) =>
    compareObjectsParkedFirst(x, y, positions, nowMs),
  );

export const toArray = (v) =>
  Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [];

export const groupObjects = (devices, groups = [], positions = {}, nowMs = Date.now()) => {
  const groupList = toArray(groups);
  const groupById = new Map();
  const groupByName = new Map();

  groupList.forEach((g) => {
    const cleanName = String(g?.name || '').trim() || 'UNGROUPED';
    if (g?.id != null) groupById.set(String(g.id), { id: g.id, name: cleanName });
    groupByName.set(cleanName.toLowerCase(), { id: g?.id ?? null, name: cleanName });
  });

  const buckets = new Map();
  const ensureBucket = (id, name) => {
    const key = String(name).toLowerCase();
    if (!buckets.has(key)) {
      buckets.set(key, { id: id ?? null, name, items: [] });
    }
    return buckets.get(key);
  };

  toArray(devices).forEach((d) => {
    const matched = d?.groupId != null ? groupById.get(String(d.groupId)) : null;
    const bucket = matched
      ? ensureBucket(matched.id, matched.name)
      : ensureBucket(null, 'UNGROUPED');
    bucket.items.push(d);
  });

  groupList.forEach((g) => {
    const cleanName = String(g?.name || '').trim();
    if (cleanName) ensureBucket(g.id ?? null, cleanName);
  });

  const result = [...buckets.values()].map((bucket) => {
    const sorted = sortObjectsParkedFirst(bucket.items, positions, nowMs);
    return {
      id: bucket.id,
      name: bucket.name,
      count: sorted.length,
      items: sorted,
    };
  });

  result.sort((a, b) => {
    if (a.name === 'UNGROUPED') return -1;
    if (b.name === 'UNGROUPED') return 1;
    return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  });

  return result;
};