import {
  DEFAULT_ACCOUNT_EMAIL,
  IMPERSONATED_USER_KEY,
  RETURN_EXPIRY_KEY,
  RETURN_TOKEN_KEY,
  RETURN_USER_KEY,
  clearSessionStorage,
  fetchOrThrow,
  fillTokens,
  isUserExpired,
  jsonRequest,
} from './clientUtils';

const RETURN_TTL_MS = 4 * 60 * 60 * 1000;

export const forceLogout = async (message) => {
  try {
    await fetch('/api/session', { method: 'DELETE', credentials: 'include' });
  } catch {}
  clearSessionStorage();
  if (message) window.alert(message);
  if (window.location.pathname !== '/login') window.location.assign('/login');
};

export const startIdleSessionWatcher = (enabled) => {
  if (!enabled) return () => {};
  const IDLE_LIMIT_MS = 60 * 60 * 1000;
  let lastActive = Date.now();
  const bump = () => {
    lastActive = Date.now();
  };
  const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
  events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));
  const timer = window.setInterval(() => {
    if (Date.now() - lastActive > IDLE_LIMIT_MS) forceLogout();
  }, 30000);
  return () => {
    events.forEach((ev) => window.removeEventListener(ev, bump));
    window.clearInterval(timer);
  };
};

export const isImpersonating = () => {
  try {
    if (!window.sessionStorage.getItem(RETURN_USER_KEY)) return false;
    const expiry = Number(window.sessionStorage.getItem(RETURN_EXPIRY_KEY) || 0);
    if (expiry && Date.now() > expiry) {
      clearSessionStorage();
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

const parseToken = (raw) => {
  let token = String(raw || '').trim();
  try {
    const parsed = JSON.parse(token);
    token = typeof parsed === 'string' ? parsed : parsed?.token || '';
  } catch {}
  return token || null;
};

const createReturnToken = async () => {
  try {
    const expiresAt = Date.now() + RETURN_TTL_MS;
    const response = await fetch('/api/session/token', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json, text/plain' },
      body: new URLSearchParams({ expiration: new Date(expiresAt).toISOString() }),
    });
    const token = response.ok ? parseToken(await response.text()) : null;
    return token ? { token, expiresAt } : null;
  } catch {
    return null;
  }
};

const remember = (adminId, userId, back) => {
  try {
    if (back && !window.sessionStorage.getItem(RETURN_USER_KEY)) {
      window.sessionStorage.setItem(RETURN_USER_KEY, String(adminId));
      window.sessionStorage.setItem(RETURN_TOKEN_KEY, back.token);
      window.sessionStorage.setItem(RETURN_EXPIRY_KEY, String(back.expiresAt));
    }
    window.localStorage.setItem(IMPERSONATED_USER_KEY, String(userId));
  } catch {}
};

const isSessionOf = async (userId) => {
  try {
    const response = await fetch('/api/session', { credentials: 'include', headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (!response.ok) return false;
    const user = await response.json();
    return String(user?.id) === String(userId);
  } catch {
    return false;
  }
};

const switchTo = async (userId) => {
  let refusal = null;

  try {
    await fetchOrThrow(`/api/session/${userId}`);
    if (await isSessionOf(userId)) return;
  } catch (error) {
    refusal = error;
  }

  try {
    const response = await fetchOrThrow(`/api/users/${userId}/token`, { method: 'POST' });
    const token = parseToken(await response.text());
    if (token) {
      await fetchOrThrow(`/api/session?token=${encodeURIComponent(token)}`);
      if (await isSessionOf(userId)) return;
    }
  } catch (error) {
    refusal = refusal || error;
  }

  let message = refusal?.message || 'The server did not allow signing in as this client.';
  if (refusal?.status === 401 || refusal?.status === 403) {
    message = 'The server did not allow you to sign in as this client. Only administrators can do this.';
  }
  if (refusal?.status === 404) message = 'This server does not support signing in as a client.';
  const failure = new Error(message);
  failure.status = refusal?.status;
  throw failure;
};

let switching = false;

export const loginAsUser = async (adminId, userId) => {
  if (switching) throw new Error('A login is already in progress.');
  switching = true;
  try {
    const target = await (await fetchOrThrow(`/api/users/${userId}`)).json();
    if (!target || String(target.id) !== String(userId)) throw new Error('Client not found.');
    if (String(target.id) === String(adminId)) throw new Error('This is your own account.');
    if (target.disabled) throw new Error('This account is disabled.');
    if (isUserExpired(target)) throw new Error('This account has expired.');

    const back = isImpersonating() ? null : await createReturnToken();
    await switchTo(userId);
    remember(adminId, userId, back);
  } finally {
    switching = false;
  }
};

export const returnToAdmin = async () => {
  const adminId = window.sessionStorage.getItem(RETURN_USER_KEY);
  const token = window.sessionStorage.getItem(RETURN_TOKEN_KEY);
  const expiry = Number(window.sessionStorage.getItem(RETURN_EXPIRY_KEY) || 0);

  if (!adminId || !token) throw new Error('Your admin session can no longer be restored. Please log in again.');
  if (expiry && Date.now() > expiry) {
    clearSessionStorage();
    throw new Error('The way back to your admin account has expired. Please log in again.');
  }

  try {
    await fetchOrThrow(`/api/session?token=${encodeURIComponent(token)}`);
  } catch {}
  if (!(await isSessionOf(adminId))) {
    clearSessionStorage();
    throw new Error('Your admin session expired. Please log in again.');
  }

  clearSessionStorage();
};

export const sendAccountEmail = async (user) => {
  let template = null;
  try {
    const res = await fetchOrThrow('/api/server');
    const serverData = await res.json();
    template = (serverData?.attributes?.notificationTemplates || []).find(
      (item) => (item.type === 'email' || !item.type) && (item.id === 'account_created' || item.name === 'account_created'),
    );
  } catch {}

  const values = {
    name: user.name || user.email,
    email: user.email,
    login_url: window.location.origin,
    link: `${window.location.origin}/forgot-password`,
    logo: '',
  };
  const subject = fillTokens(template?.subject || DEFAULT_ACCOUNT_EMAIL.subject, values, false).slice(0, 250);
  const content = template?.content || DEFAULT_ACCOUNT_EMAIL.content;
  const text = fillTokens(content, values, false);
  const html = fillTokens(content, values, true).replace(/\r?\n/g, '<br>');

  await fetchOrThrow(`/api/notifications/send/mail?userId=${user.id}`, jsonRequest('POST', { subject, digest: text, body: html }));
};