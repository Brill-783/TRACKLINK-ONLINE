// Scheduled report emails, sent by the TrackLink mailer
const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');

export const COVERS = [
  { value: '24h', label: 'Last 24 hours' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
];

// The period a report covers, ending at `end`
export function windowFor(covers, end) {
  const midnight = new Date(end);
  midnight.setHours(0, 0, 0, 0);
  if (covers === 'today') return { from: midnight, to: end };
  if (covers === 'yesterday') return { from: new Date(midnight - DAY), to: midnight };
  const days = { '7d': 7, '30d': 30 }[covers] || 1;
  return { from: new Date(end - days * DAY), to: end };
}

// Period used by the Generate button
export const periodFor = (report) => windowFor(report.covers, new Date());

const atTime = (date, time) => {
  const [h, m] = (time || '08:00').split(':').map(Number);
  const d = new Date(date);
  d.setHours(h, m, 0, 0);
  return d;
};

// Monthly sends are listed one by one so they always land on the chosen day
const monthly = (plan, now) => {
  const day = Number(plan.day || 1);
  const at = (offset) => atTime(new Date(now.getFullYear(), now.getMonth() + offset, day), plan.time);
  const first = at(0) > now ? 0 : 1;
  return Array.from({ length: 36 }, (_, i) => ({ from: at(first + i - 1), to: at(first + i) }));
};

export function plansFor(form, now = new Date()) {
  const plans = [];
  const s = form.schedule || {};
  if (s.daily?.on) {
    let to = atTime(now, s.daily.time);
    if (to <= now) to = atTime(new Date(now.getTime() + DAY), s.daily.time);
    plans.push({ key: 'daily', label: 'Daily', rule: 'FREQ=DAILY', events: [{ from: new Date(to - DAY), to }] });
  }
  if (s.weekly?.on) {
    const next = new Date(now);
    next.setDate(next.getDate() + ((Number(s.weekly.day || 1) - next.getDay() + 7) % 7));
    let to = atTime(next, s.weekly.time);
    if (to <= now) to = new Date(to.getTime() + 7 * DAY);
    plans.push({ key: 'weekly', label: 'Weekly', rule: 'FREQ=WEEKLY', events: [{ from: new Date(to - 7 * DAY), to }] });
  }
  if (s.monthly?.on) plans.push({ key: 'monthly', label: 'Monthly', events: monthly(s.monthly, now) });
  return plans;
}

export const nextSend = (form) => {
  const times = plansFor(form).map((p) => p.events[0].to);
  return times.length ? new Date(Math.min(...times)) : null;
};

export const hasSchedule = (form) => Object.values(form.schedule || {}).some((p) => p?.on);

export const serverType = (def) => {
  if (def.src.length > 1) return 'combined';
  return ['summary', 'trips', 'stops', 'route', 'events'].includes(def.src[0]) ? def.src[0] : null;
};

// Report settings the e-mailed link has to restore
const FILTERS = ['title', 'minStop', 'days', 'timeFrom', 'timeTo', 'skipBlank'];

// The mailer keeps the schedule and sends it, so any email address works
async function mailer(reportSchedule) {
  const res = await fetch('/api/mail/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reportSchedule }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.saved !== 'report-schedule') throw new Error(data.error || `The mailer refused the schedule (${res.status})`);
}

export async function removeSchedule(links = []) {
  for (const { mailerId, reportId, calendarId } of links) {
    if (mailerId) {
      await mailer({ delete: mailerId });
      continue;
    }
    // Schedules saved earlier on the Traccar server
    for (const url of [`/api/reports/${reportId}`, `/api/calendars/${calendarId}`]) {
      const res = await fetch(url, { method: 'DELETE' });
      if (!res.ok && res.status !== 404) throw new Error(`Could not remove the old schedule (${res.status})`);
    }
  }
}

// The Channels "report" email, as saved in this browser
const template = () => {
  try {
    return JSON.parse(localStorage.getItem('tl-report-email'));
  } catch {
    return null;
  }
};

export async function syncSchedule(form, def) {
  const plans = plansFor(form);
  if (!plans.length) {
    await removeSchedule(form.server);
    return [];
  }
  const type = serverType(def);
  if (!type) throw new Error('This report type shows live data only, so it cannot be scheduled');
  const old = form.server?.find((l) => l.mailerId)?.mailerId;
  const id = old || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await mailer({
    id,
    type,
    uiType: form.type,
    format: form.format,
    daily: Boolean(def.daily),
    ...Object.fromEntries(FILTERS.map((k) => [k, form[k]])),
    deviceIds: form.deviceIds,
    emails: form.emails || [],
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    template: template(),
    plans: plans.map((p) => ({ events: p.events, step: { daily: DAY, weekly: 7 * DAY }[p.key] || null })),
  });
  await removeSchedule((form.server || []).filter((l) => !l.mailerId));
  return [{ mailerId: id }];
}

// Reads the link in a scheduled e-mail: .../reports/<type>?deviceId=1&from=...&to=...
export function readLink(location = window.location) {
  const type = location.pathname.match(/\/reports\/(summary|trips|stops|route|events|combined)\/?$/)?.[1];
  const q = new URLSearchParams(location.search);
  if (!type || !q.get('from') || !q.get('to')) return null;
  return { type, from: q.get('from'), to: q.get('to'), deviceIds: q.getAll('deviceId').map(Number) };
}

const api = async (url) => {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
};

export async function reportFromLink(link) {
  const wanted = [...link.deviceIds].sort((a, b) => a - b).join(',');
  const saved = await api('/api/reports').catch(() => []);
  const a = saved.find((r) => r.type === link.type && r.attributes?.uiDevices === wanted)?.attributes || {};
  const fallback = { summary: 'General information', trips: 'Drive time', stops: 'Stops', route: 'Object history', events: 'Events', combined: 'Drives and stops' };
  return {
    ...JSON.parse(a.uiOptions || '{}'), format: 'HTML', type: a.uiType || fallback[link.type],
    deviceIds: link.deviceIds, from: link.from, to: link.to,
  };
}
