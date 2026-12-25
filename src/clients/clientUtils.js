export const UNLIMITED_DEVICE_LIMIT = -1;
export const UNIT_GROUPS_PER_PAGE = 4;

export const COLUMN_STORAGE_KEY = 'tracklink:clientColumns:v2';
export const USERS_REFRESH_MS = 15000;
export const DEVICES_REFRESH_MS = 120000;
export const LOGINS_POLL_MS = 5000;
export const CLOCK_TICK_MS = 15000;
export const LOGINS_OVERLAP_MS = 180000;
export const LOGINS_QUICK_DAYS = 7;
export const LOGIN_HISTORY_SLICES = [[0, 30], [30, 120], [120, 365]];
export const LOGIN_CACHE_KEY = 'tracklink:lastLogins';
export const DEVICE_CONCURRENCY = 8;
export const BULK_CONCURRENCY = 5;
export const PRE_ADMIN_UNITS_KEY = 'tlUnitsBeforeAdmin';
export const PRE_ADMIN_UNITS_MAX_LENGTH = 1500;
export const ADMIN_PRIVILEGES = {
  deviceLimit: UNLIMITED_DEVICE_LIMIT,
  readonly: false,
  deviceReadonly: false,
  limitCommands: false,
  disableReports: false,
  fixedEmail: false,
};

export const SEND_EMAIL_LABEL = 'Send account details by email';
export const ACCOUNT_DISABLED_MESSAGE = 'This account is disabled. Please contact your administrator.';
export const SUBSCRIPTION_EXPIRED_MESSAGE = 'This account subscription has expired.';

export const DEFAULT_ACCOUNT_EMAIL = {
  subject: 'Welcome to TrackLink GPS',
  content: 'Hello [name], Your TrackLink GPS account has been created. Portal Link: [login_url]. Please use the "Forgot password" link on the login page to set your password.',
};

export const directoryCache = { ownerId: null, users: [], userDevices: {}, allDevices: null, groups: [] };

export const readLoginCache = (ownerId) => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(LOGIN_CACHE_KEY));
    if (stored && String(stored.ownerId) === String(ownerId)) {
      const logins = {};
      Object.entries(stored.logins || {}).forEach(([id, value]) => {
        const date = new Date(value);
        if (!Number.isNaN(date.getTime())) logins[id] = date;
      });
      return { logins, polledAt: Number(stored.polledAt) || 0, historyDone: Boolean(stored.historyDone) };
    }
  } catch {}
  return { logins: {}, polledAt: 0, historyDone: false };
};

export const REQUEST_TIMEOUT_MS = 25000;

export const EMAIL_TAKEN_MESSAGE = 'This email is already registered in the system.';

const STATUS_MESSAGES = {
  400: 'The server did not accept these details. Please check them and try again.',
  401: 'The server refused this action. Your login may have ended, or your account is not allowed to do this. Reload the page and try again.',
  403: 'Your account is not allowed to do this.',
  404: 'This client no longer exists. Refresh the list.',
  405: 'The server blocked this action. A proxy or firewall may not allow PUT / DELETE requests.',
  409: 'This client was changed by someone else. Refresh and try again.',
  413: 'The request was too large.',
  429: 'Too many requests. Please wait a moment and try again.',
  500: 'The server had a problem. Please try again in a moment.',
  502: 'The server is not reachable right now. Please try again in a moment.',
  503: 'The server is busy. Please try again in a moment.',
};

const MESSAGE_RULES = [
  { test: /user limit/i, text: 'You have reached the number of clients your account is allowed to create.' },
  { test: /administrator access required|admin access/i, text: 'Only administrators can do this.' },
  { test: /manager access required/i, text: 'Only administrators and managers can do this.' },
  { test: /user access denied|access denied/i, text: 'You are not allowed to manage this client.' },
  { test: /read.?only/i, text: 'Your account is read-only, so it cannot make changes.' },
];

/** Turns what the server said into something a person can read. `text` is empty when nothing useful was said. */
const friendlyServerMessage = (raw, method, url) => {
  const path = String(url).split('?')[0];
  const writesUser = (method === 'POST' || method === 'PUT') && /^\/api\/users(\/\d+)?$/.test(path);
  if (writesUser && /duplicate|unique|already exist/i.test(raw)) return { text: EMAIL_TAKEN_MESSAGE, duplicate: true };
  const rule = MESSAGE_RULES.find((item) => item.test.test(raw));
  if (rule) return { text: rule.text };
  if (!raw || /sql|exception|java\.|org\.|stack trace/i.test(raw)) return { text: '' };
  return { text: raw };
};

const cleanServerMessage = (raw) => {
  const text = String(raw ?? '').trim();
  if (!text || /^<(!doctype|html)/i.test(text)) return '';
  const line = text.split(/\r?\n/)[0].replace(/^[\w.$]+(Exception|Error):\s*/, '').trim();
  return line.length > 220 ? `${line.slice(0, 217)}...` : line;
};

export const fetchOrThrow = async (url, options = {}) => {
  const { timeout = REQUEST_TIMEOUT_MS, signal: outer, headers, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const forwardAbort = () => controller.abort();
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener('abort', forwardAbort, { once: true });
  }

  let response;
  try {
    response = await fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      ...rest,
      headers: { Accept: 'application/json', ...(headers || {}) },
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError' && outer?.aborted) throw error;
    const failure = new Error(
      error?.name === 'AbortError'
        ? 'The server took too long to answer. Please try again.'
        : 'Cannot reach the server. Check your connection and try again.',
    );
    failure.status = 0;
    failure.code = error?.name === 'AbortError' ? 'timeout' : 'network';
    throw failure;
  } finally {
    clearTimeout(timer);
    if (outer) outer.removeEventListener('abort', forwardAbort);
  }

  if (!response.ok) {
    let message = '';
    try {
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = await response.json();
        message = cleanServerMessage(json?.message || json?.error || '');
      } else {
        message = cleanServerMessage(await response.text());
      }
    } catch {}
    const method = String(rest.method || 'GET').toUpperCase();
    const route = `${method} ${String(url).split('?')[0]}`;
    const friendly = friendlyServerMessage(message, method, url);
    const text = response.status === 405
      ? STATUS_MESSAGES[405]
      : friendly.text || STATUS_MESSAGES[response.status] || 'Something went wrong. Please try again.';
    const failure = new Error(text);
    failure.status = response.status;
    failure.serverMessage = message;
    failure.request = route;
    failure.duplicate = Boolean(friendly.duplicate);
    // The technical detail stays in the browser console, not in front of the customer.
    console.warn('[TrackLink]', route, response.status, message || '(no message from server)');
    throw failure;
  }
  return response;
};

export const isSessionAlive = async () => {
  try {
    const response = await fetch('/api/session', { credentials: 'include', headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (response.ok) return true;
    return response.status !== 401 && response.status !== 404;
  } catch {
    return true;
  }
};

/** For PUT / POST / DELETE: if the server answers 401 while the session is still alive, retry once. */
export const writeOrThrow = async (url, options = {}) => {
  try {
    return await fetchOrThrow(url, options);
  } catch (error) {
    if (error?.status !== 401) throw error;
    if (!(await isSessionAlive())) throw error;
    await new Promise((resolve) => setTimeout(resolve, 400));
    return fetchOrThrow(url, options);
  }
};

export const SESSION_CACHE_KEY = 'tl_cached_user';
export const IMPERSONATED_USER_KEY = 'impersonatedUserId';
export const RETURN_USER_KEY = 'tlAdminReturnUserId';
export const RETURN_TOKEN_KEY = 'tlAdminReturnToken';
export const RETURN_EXPIRY_KEY = 'tlAdminReturnExpiry';

export const clearSessionStorage = () => {
  let token = null;
  try {
    token = window.sessionStorage.getItem(RETURN_TOKEN_KEY);
    window.localStorage.removeItem(SESSION_CACHE_KEY);
    window.localStorage.removeItem(IMPERSONATED_USER_KEY);
    window.sessionStorage.removeItem(IMPERSONATED_USER_KEY);
    [RETURN_USER_KEY, RETURN_TOKEN_KEY, RETURN_EXPIRY_KEY].forEach((key) => window.sessionStorage.removeItem(key));
  } catch {}
  if (token) {
    fetch('/api/session/token/revoke', {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }),
    }).catch(() => {});
  }
};

export const MAX_NAME_LENGTH = 80;
export const MAX_EMAIL_LENGTH = 120;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_BULK = 200;

export const sanitizeText = (value, max = 255) =>
  String(value ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export const normalizeEmail = (value) => sanitizeText(value, MAX_EMAIL_LENGTH).toLowerCase();

export const isValidEmail = (value) => /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/.test(value);

export const passwordIssue = (password) => {
  const text = String(password || '');
  if (text.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters`;
  if (text.length > MAX_PASSWORD_LENGTH) return `Use at most ${MAX_PASSWORD_LENGTH} characters`;
  if (!/[A-Za-z]/.test(text) || !/\d/.test(text)) return 'Use letters and numbers';
  if (/^(.)\1+$/.test(text)) return 'This password is too simple';
  return '';
};

export const safeAttributes = (attributes) => {
  const out = {};
  if (attributes && typeof attributes === 'object' && !Array.isArray(attributes)) {
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
      out[key] = value;
    });
  }
  return out;
};

export const createActionGuard = ({ max = 5, windowMs = 60000 } = {}) => {
  const hits = [];
  return () => {
    const now = Date.now();
    while (hits.length && now - hits[0] > windowMs) hits.shift();
    if (hits.length >= max) return false;
    hits.push(now);
    return true;
  };
};

export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const fillTokens = (text, values, escape) =>
  String(text || '').replace(/\[([a-z_.]+)\]/gi, (match, key) => {
    if (!(key in values)) return match;
    return escape ? escapeHtml(values[key]) : values[key];
  });

export const isUserExpired = (user) => {
  if (!user?.expirationTime) return false;
  const expTimestamp = new Date(user.expirationTime).getTime();
  if (Number.isNaN(expTimestamp)) return false;
  return Date.now() > expTimestamp;
};

export const parseDate = (value) => {
  if (!value) return null;
  let input = value;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value)) {
    input = `${value.replace(' ', 'T')}Z`;
  }
  const date = new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const pad = (n) => String(n).padStart(2, '0');

export const formatDateTime = (date) =>
  `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

export const toDateInput = (value) => {
  const date = parseDate(value);
  return date ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` : '';
};

export const getStatus = (user) => {
  if (user.disabled) return { label: 'Disabled', color: 'error' };
  if (isUserExpired(user)) return { label: 'Expired', color: 'warning' };
  return { label: 'Active', color: 'success' };
};

export const getGroup = (user) => {
  if (user.administrator) return 'Admin';
  if (user.userLimit) return 'Manager';
  return 'User';
};

export const hasNoDeviceLimit = (user) => Number(user.deviceLimit) < 0;
export const formatDeviceLimit = (user) => (hasNoDeviceLimit(user) ? 'Unlimited' : String(user.deviceLimit ?? 0));
export const formatExpiration = (user) => {
  const date = parseDate(user.expirationTime);
  return date ? formatDateTime(date) : 'Unlimited';
};

export const resolveLastLoginDate = (userId, context) => {
  const recorded = context.logins?.[userId];
  if (String(userId) === String(context.currentUserId) && !document.hidden) {
    const liveDate = new Date(context.nowMs || Date.now());
    if (!recorded || liveDate > recorded) return liveDate;
  }
  return recorded || null;
};

export const COLUMNS = [
  { key: 'id', label: 'ID', width: 70, sort: (u) => Number(u.id), text: (u) => u.id },
  { key: 'active', label: 'Active', width: 110, sort: (u) => getStatus(u).label, text: (u) => getStatus(u).label },
  { key: 'name', label: 'Name', width: 180, optional: true, sort: (u) => String(u.name || '').toLowerCase(), text: (u) => u.name || '' },
  { key: 'email', label: 'Email', width: 290, required: true, sort: (u) => String(u.email || '').toLowerCase(), text: (u) => u.email || '' },
  { key: 'group', label: 'Group', width: 115, sort: getGroup, text: getGroup },
  { key: 'devices', label: 'Devices', width: 115, sort: (u, ctx) => ctx.devices[u.id]?.length ?? -1, text: (u, ctx) => ctx.devices[u.id]?.length ?? 0 },
  { key: 'limit', label: 'Devices limit', width: 145, sort: (u) => (hasNoDeviceLimit(u) ? Number.MAX_SAFE_INTEGER : Number(u.deviceLimit || 0)), text: formatDeviceLimit },
  { key: 'expiration', label: 'Expiration date', width: 200, sort: (u) => parseDate(u.expirationTime)?.getTime() ?? Number.MAX_SAFE_INTEGER, text: formatExpiration },
  {
    key: 'lastLogin',
    label: 'Last login',
    width: 195,
    sort: (u, ctx) => resolveLastLoginDate(u.id, ctx)?.getTime() ?? 0,
    text: (u, ctx) => {
      const date = resolveLastLoginDate(u.id, ctx);
      if (date) return formatDateTime(date);
      return ctx.loginsPending ? '-' : '-';
    },
  },
];

export const readHiddenColumns = () => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(COLUMN_STORAGE_KEY));
    if (Array.isArray(stored)) return stored;
  } catch {}
  return COLUMNS.filter((c) => c.optional).map((c) => c.key);
};

export const toCsvCell = (value) => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const mergeUsers = (previous, next) => {
  if (!previous.length) return next;
  const old = new Map(previous.map((user) => [user.id, user]));
  let changed = previous.length !== next.length;
  const merged = next.map((user, index) => {
    const before = old.get(user.id);
    if (before && JSON.stringify(before) === JSON.stringify(user)) {
      if (previous[index] !== before) changed = true;
      return before;
    }
    changed = true;
    return user;
  });
  return changed ? merged : previous;
};

export const sameDevices = (a, b) =>
  Array.isArray(a) &&
  Array.isArray(b) &&
  a.length === b.length &&
  a.every((device, index) => device.id === b[index].id && device.name === b[index].name && device.groupId === b[index].groupId);

export const runPool = async (items, limit, worker) => {
  let index = 0;
  let failed = 0;
  const lane = async () => {
    while (index < items.length) {
      const item = items[index];
      index += 1;
      try {
        await worker(item);
      } catch {
        failed += 1;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
  return failed;
};

export const jsonRequest = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  credentials: 'include',
  body: JSON.stringify(body),
});

export const toUnitList = (data) => data.map((d) => ({ id: d.id, name: d.name, groupId: d.groupId ?? null }));

export const fetchUnits = async (query) => {
  const res = await fetchOrThrow(`/api/devices?${query}&excludeAttributes=true`);
  return toUnitList(await res.json());
};

export const changeUnitLinks = async (method, userId, deviceIds) => {
  if (!deviceIds.length) return;
  const links = deviceIds.map((deviceId) => ({ userId: Number(userId), deviceId }));
  const res = await fetch('/api/permissions/bulk', jsonRequest(method, links));
  if (res.ok) return;
  if (![400, 403, 404, 405].includes(res.status)) {
    throw new Error((await res.text()) || `Request failed with status ${res.status}`);
  }
  const failed = await runPool(links, BULK_CONCURRENCY, (link) => fetchOrThrow('/api/permissions', jsonRequest(method, link)));
  if (failed) throw new Error(`${failed} of ${links.length} units could not be updated.`);
};

export const withPreAdminUnits = (attributes, unitIds) =>
  JSON.stringify(unitIds).length > PRE_ADMIN_UNITS_MAX_LENGTH
    ? attributes
    : { ...attributes, [PRE_ADMIN_UNITS_KEY]: unitIds };