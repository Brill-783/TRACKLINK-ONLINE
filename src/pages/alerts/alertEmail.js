const TEMPLATES_KEY = 'tracklink_email_templates_v5';
export const TEMPLATE_ATTR = 'eventEmailTemplate';

const json = async (url, options) => {
  const res = await fetch(url, { credentials: 'include', ...options });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
};

const localEventTemplate = () => {
  try {
    const list = JSON.parse(localStorage.getItem(TEMPLATES_KEY) || '[]');
    return list.find((t) => t?.id === 'event' && String(t.content || '').trim()) || null;
  } catch (_) { return null; }
};

const accountEventTemplate = async () => {
  try {
    const session = await json('/api/session');
    const raw = session?.attributes?.[TEMPLATE_ATTR];
    const tpl = raw ? JSON.parse(raw) : null;
    return tpl?.content ? { id: 'event', ...tpl } : null;
  } catch (_) { return null; }
};

// The Event template saved on the account is the latest copy (it is updated every time the
// template is saved in Channels). The browser copy is only the fallback.
export const getEventEmailTemplate = async () =>
  (await accountEventTemplate()) || localEventTemplate();

export const checkEmailRecipients = async () => [];

export const parseRecipients = (emails) => [...new Set(
  (Array.isArray(emails) ? emails : String(emails || '').split(/[;,]/))
    .flatMap((e) => String(e || '').split(/[;,]/))
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)),
)];

export const MAIL_ERROR_MESSAGE =
  'Email could not be sent at the moment. Please try again later. If the problem continues, please contact support.';

const channelModules = import.meta.glob('/src/**/ChannelsPage.{jsx,js}');
const loadChannelsModule = async () => {
  const loader = Object.values(channelModules)[0];
  if (!loader) throw new Error('ChannelsPage.jsx not found under /src');
  const mod = await loader();
  if (typeof mod.renderEventEmail !== 'function') {
    throw new Error('renderEventEmail is not exported from ChannelsPage.jsx');
  }
  return mod;
};

const addressModules = import.meta.glob('/src/**/googleAddress.{js,jsx}');

export const resolveAddressName = async (data = {}) => {
  const existing = String(data.address || data.location || '').trim();
  if (existing && existing !== '-' && !/^-?\d+\.\d+\s*,\s*-?\d+\.\d+$/.test(existing)) return existing;
  const lat = Number(data.latitude);
  const lng = Number(data.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '';
  try {
    const loader = Object.values(addressModules)[0];
    if (loader) {
      const mod = await loader();
      const cached = mod.getCachedGoogleAddress?.(mod.addressCacheKey?.(lat, lng));
      if (cached) return cached;
      const name = await mod.fetchGoogleAddress?.(lat, lng);
      if (String(name || '').trim()) return String(name).trim();
    }
  } catch (_) {}
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=en`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const result = await res.json();
      const a = result?.address || {};
      const name = [
        a.road || a.pedestrian || a.neighbourhood || a.suburb,
        a.city || a.town || a.village || a.county,
        a.state,
        a.country,
      ].filter(Boolean).join(', ') || result?.display_name || '';
      if (name) return name;
    }
  } catch (_) {}
  return '';
};

const fixLabels = (text) =>
  String(text || '')
    .replace(/Location\s*\/\s*Address\s*:/gi, 'Location:')
    .replace(/Heading\s*\/\s*Course\s*:/gi, 'Heading:');

export const sendAlertEventEmail = async ({ emails = [], ...data }) => {
  const list = parseRecipients(emails);
  if (!list.length) {
    console.warn('[alerts] email skipped: no valid recipient on this alert', emails);
    return [];
  }

  // 1. address name, 2. Event template from ChannelsPage, 3. render with event data.
  const address = await resolveAddressName(data);
  const { renderEventEmail } = await loadChannelsModule();
  const rendered = renderEventEmail(await getEventEmailTemplate(), { ...data, address, location: address });
  const subject = fixLabels(rendered.subject);
  const body = fixLabels(rendered.body);

  if (!subject || !body) throw new Error('Event email template rendered empty subject/body');

  // 4. SAME payload as ChannelsPage sendEmail(): { to, subject, body }
  //    Do NOT use { text: body } - the backend ignores it and the mail fails.
  return Promise.all(list.map(async (to) => {
    try {
      const res = await fetch('/api/mail/send', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to, subject, body }),
      });
      const payloadText = await res.text().catch(() => '');
      let payload = null;
      try { payload = payloadText ? JSON.parse(payloadText) : null; } catch (_) {}
      const ok = res.ok && payload?.ok !== false;
      if (!ok) console.warn('[alerts] /api/mail/send failed', res.status, payloadText);
      return { email: to, ok, error: ok ? '' : MAIL_ERROR_MESSAGE };
    } catch (err) {
      console.warn('[alerts] /api/mail/send error', err);
      return { email: to, ok: false, error: MAIL_ERROR_MESSAGE };
    }
  }));
};

export default sendAlertEventEmail;
