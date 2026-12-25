// The logo file in the app's public folder
const LOGO_PATH = '/logo.png';
const LOGO = `${window.location.origin}${LOGO_PATH}`;

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const num = (v) => Number(v) || 0;
const sum = (rows, k) => rows.reduce((a, r) => a + num(r?.[k]), 0);
const max = (rows, k) => rows.reduce((a, r) => Math.max(a, num(r?.[k])), 0);
const km = (m) => `${(num(m) / 1000).toFixed(2)} km`;
const kmh = (knots) => `${Math.round(num(knots) * 1.852)} km/h`;
const time = (ms) => {
  const m = Math.max(0, Math.round(num(ms) / 60000));
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};
const stampOf = (r) => r.startTime || r.eventTime || r.fixTime || r.actionTime || r.time;
const longDay = (s) => new Date(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const clock = (s) => (s ? new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '-');
const words = (s) => String(s ?? '-').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()).replace(/ ([A-Z])/g, (m) => m.toLowerCase());

const TOTALS = {
  plain: (r) => [['Records', r.length]],
  summary: (r) => [['Vehicles', r.length], ['Distance', km(sum(r, 'distance'))], ['Engine hours', time(sum(r, 'engineHours'))], ['Top speed', kmh(max(r, 'maxSpeed'))]],
  odometer: (r) => [['Distance travelled', km(sum(r, 'distance'))]],
  daily: (r) => [['Days', r.length], ['Distance', km(sum(r, 'distance'))], ['Average per day', km(sum(r, 'distance') / (r.length || 1))]],
  trips: (r) => [['Trips', r.length], ['Distance', km(sum(r, 'distance'))], ['Drive time', time(sum(r, 'duration'))], ['Top speed', kmh(max(r, 'maxSpeed'))]],
  travel: (r) => [['Journeys', r.length], ['Distance', km(sum(r, 'distance'))], ['Drive time', time(sum(r, 'duration'))]],
  activity: (r) => {
    const drives = r.filter((x) => x.averageSpeed !== undefined);
    const stops = r.filter((x) => x.averageSpeed === undefined);
    return [['Drives', drives.length], ['Driving', time(sum(drives, 'duration'))], ['Stops', stops.length], ['Stopped', time(sum(stops, 'duration'))]];
  },
  stops: (r) => [['Stops', r.length], ['Time stopped', time(sum(r, 'duration'))], ['Longest stop', time(max(r, 'duration'))]],
  speed: (r) => [['Violations', r.length], ['Highest speed', kmh(max(r, 'speed'))]],
  events: (r) => [['Events', r.length]],
  route: (r) => [['Positions', r.length], ['Top speed', kmh(max(r, 'speed'))]],
  sensor: (r) => [['Readings', r.length]],
  status: (r) => [['Records', r.length]],
};

const css = (accent) => `:root{--c:${accent}}
@page{size:A4 landscape;margin:0}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;padding:24px 16px;background:#F1F5F9;color:#111827;font:12px/1.45 "Inter","Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums}
.sheet{max-width:1120px;margin:0 auto;background:#fff;border-radius:8px;padding:32px;border-top:4px solid var(--c)}
.frame{width:100%;table-layout:fixed;border-collapse:collapse}.frame>*>tr>td{padding:0;border:0}
.gap{height:0}
header{display:flex;justify-content:space-between;align-items:center;gap:16px}
header img{height:30px;max-width:220px;object-fit:contain}
header .made{color:#6B7280;text-align:right;font-size:11px}
h1{font-size:24px;line-height:1.2;margin:22px 0 2px;letter-spacing:-.02em}
.type{margin:0;color:#6B7280;font-size:13px}
dl{display:flex;flex-wrap:wrap;gap:10px 48px;margin:16px 0 0;padding:12px 0;border-top:1px solid #E5E7EB;border-bottom:1px solid #E5E7EB}
dt{color:#6B7280;font-size:11px}dd{margin:0;font-weight:600}
section{margin-top:26px}
h2{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:0 0 10px;font-size:15px;break-after:avoid}
h2 small{font-weight:400;color:#6B7280;font-size:11px}
h3{margin:16px 0 4px;font-size:12px;break-after:avoid}
.totals{display:flex;flex-wrap:wrap;gap:8px 40px;margin-bottom:12px;break-inside:avoid}
.totals span{display:block;color:#6B7280;font-size:11px}.totals b{font-size:18px}
.wrap{overflow-x:auto}
table.data{width:100%;border-collapse:collapse}
.data th{text-align:left;padding:7px 8px;border-bottom:2px solid #111827;font-size:11px;white-space:nowrap}
.data td{padding:7px 8px;border-bottom:1px solid #E5E7EB;vertical-align:top}
.data tr{break-inside:avoid}
.data.dense td{padding:3px 8px;font-size:11px}
.data.ruled th,.data.ruled td{border:1px solid #CBD5E1}
.data tfoot td{font-weight:700;border-top:2px solid #111827}
.r{text-align:right!important}
.bar{height:5px;border-radius:3px;background:var(--c);margin-top:4px;min-width:2px}
.line{list-style:none;margin:0;padding:0}
.line li{display:grid;grid-template-columns:52px 14px 1fr auto;gap:10px;break-inside:avoid}
.line .dot{position:relative}.line .dot:before{content:"";position:absolute;left:6px;top:0;bottom:0;width:2px;background:#E5E7EB}
.line .dot:after{content:"";position:absolute;left:2px;top:4px;width:10px;height:10px;border-radius:50%;background:#fff;border:2px solid var(--c);box-sizing:border-box}
.line .drive .dot:after{background:var(--c)}
.line li>div{padding-bottom:14px}.line small{display:block;color:#6B7280}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.card{border:1px solid #E5E7EB;border-radius:8px;padding:12px;break-inside:avoid}
.card b.big{display:block;font-size:22px}.card small{display:block;color:#6B7280}
.over{border-left:4px solid #DC2626}.over b.big{color:#DC2626}
.odo{display:flex;flex-wrap:wrap;align-items:center;gap:20px;font-size:20px;font-weight:700}.odo small{display:block;font-size:11px;font-weight:400;color:#6B7280}
svg.chart{width:100%;height:140px;margin-bottom:10px}
.empty{padding:20px;text-align:center;color:#6B7280;border:1px dashed #CBD5E1;border-radius:8px}
.sign{display:flex;flex-wrap:wrap;gap:32px 48px;margin-top:40px;break-inside:avoid}.sign div{flex:1;border-top:1px solid #6B7280;padding-top:6px;color:#6B7280}
footer{margin-top:28px;padding-top:10px;border-top:1px solid #E5E7EB;color:#9CA3AF;font-size:10px}
button{position:fixed;right:20px;bottom:20px;border:0;border-radius:10px;padding:11px 18px;background:var(--c);color:#fff;font:600 13px Arial;cursor:pointer}
@media(max-width:600px){body{padding:0}.sheet{padding:16px;border-radius:0}header .made{font-size:10px}h1{font-size:20px}dl{gap:8px 24px}.line li{grid-template-columns:44px 14px 1fr}.line li>b{grid-column:3}}
@media print{body{padding:0;background:#fff}.sheet{max-width:none;padding:0 10mm;border:0;border-radius:0}.gap{height:9mm}.wrap{overflow:visible}button{display:none}}`;

const table = (head, rows, cls = '', foot = '') =>
  `<div class="wrap"><table class="data ${cls}"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody>${foot}</table></div>`;
const tr = (cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;

const byDay = (items, render) => {
  const days = new Map();
  items.forEach((item) => {
    const key = stampOf(item.r) ? longDay(stampOf(item.r)) : '';
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(item);
  });
  return [...days].map(([day, list]) => `${day ? `<h3>${esc(day)}</h3>` : ''}${render(list)}`).join('');
};

const chart = (values) => {
  const points = values.map(Number).filter((v) => Number.isFinite(v));
  if (points.length < 2) return '';
  const low = Math.min(...points);
  const span = Math.max(...points) - low || 1;
  const path = points.map((v, i) => `${((i / (points.length - 1)) * 1000).toFixed(1)},${(130 - ((v - low) / span) * 120).toFixed(1)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 1000 140" preserveAspectRatio="none" role="img" aria-label="Trend"><polyline fill="none" stroke="var(--c)" stroke-width="2" vector-effect="non-scaling-stroke" points="${path}"/></svg><div class="type">Lowest ${esc(low)} · Highest ${esc(low + (span === 1 && Math.max(...points) === low ? 0 : span))}</div>`;
};

// Each renderer receives one vehicle: items = [{ r: raw row, v: formatted values by key, cells }]
const generic = (items, head, cls = '') => byDay(items, (list) => table(head, list.map((x) => tr(x.cells.map(esc))), cls));

const BODY = {
  plain: (items, head) => table(head, items.map((x) => tr(x.cells.map(esc)))),
  route: (items, head) => generic(items, head, 'dense'),
  trips: (items) =>
    byDay(items, (list) =>
      table(['Time', 'From → To', 'Distance', 'Duration', 'Avg speed', 'Max speed'], list.map(({ r, v }) =>
        tr([`<b>${clock(r.startTime)} – ${clock(r.endTime)}</b>`, `${esc(v.from)}<br>→ ${esc(v.to)}`, esc(v.dist), esc(v.dur), esc(v.avg ?? kmh(r.averageSpeed)), esc(v.max ?? kmh(r.maxSpeed))])))),
  travel: (items) =>
    table(['Date', 'Departed', 'From', 'Arrived', 'To', 'Distance', 'Driver', 'Purpose of trip'], items.map(({ r, v }) =>
      tr([r.startTime ? new Date(r.startTime).toLocaleDateString('en-GB') : '-', clock(r.startTime), esc(v.from), clock(r.endTime), esc(v.to), esc(v.dist), esc(v.driver ?? '-'), ''])), 'ruled',
      `<tfoot><tr><td colspan="5">Total</td><td>${km(sum(items.map((x) => x.r), 'distance'))}</td><td colspan="2"></td></tr></tfoot>`) +
    '<div class="sign"><div>Driver signature and date</div><div>Supervisor signature and date</div></div>',
  activity: (items) =>
    byDay(items, (list) =>
      `<ul class="line">${list.map(({ r, v }) => {
        const drive = r.averageSpeed !== undefined;
        const place = drive ? `${esc(v.from ?? r.startAddress ?? '-')} → ${esc(v.to ?? r.endAddress ?? '-')}` : esc(v.from ?? r.address ?? '-');
        return `<li class="${drive ? 'drive' : 'stop'}"><b>${clock(r.startTime)}</b><span class="dot"></span><div><b>${drive ? 'Drive' : 'Stop'} · ${time(r.duration)}</b><small>${place}${v.driver && v.driver !== '-' ? ` · ${esc(v.driver)}` : ''}</small></div><b>${drive ? km(r.distance) : ''}</b></li>`;
      }).join('')}</ul>`),
  stops: (items) => {
    const longest = Math.max(1, max(items.map((x) => x.r), 'duration'));
    return byDay(items, (list) =>
      table(['Arrived', 'Left', 'Location', 'Stopped for', 'Engine hours'], list.map(({ r, v }) =>
        tr([clock(r.startTime), clock(r.endTime), esc(v.addr), `${esc(v.dur)}<div class="bar" style="width:${Math.round((100 * num(r.duration)) / longest)}%"></div>`, esc(v.hours)]))));
  },
  speed: (items, head, { limit }) =>
    `<div class="cards">${items.map(({ r, v }) =>
      `<div class="card over"><b class="big">${kmh(r.speed)}</b>${limit ? `<b>${Math.max(0, Math.round(num(r.speed) * 1.852 - limit))} km/h over the ${esc(limit)} km/h limit</b>` : ''}<small>${esc(v.time)}</small><small>${esc(v.addr)}</small></div>`).join('')}</div>`,
  events: (items) =>
    byDay(items, (list) =>
      `<ul class="line">${list.map(({ r, v }) =>
        `<li><b>${clock(r.eventTime)}</b><span class="dot"></span><div><b>${esc(words(v.event))}</b>${v.fence && v.fence !== '-' ? `<small>${esc(v.fence)}</small>` : ''}</div><b></b></li>`).join('')}</ul>`),
  odometer: (items) =>
    items.map(({ r }) =>
      `<div class="card odo"><div><small>Start odometer</small>${km(r.startOdometer)}</div>→<div><small>End odometer</small>${km(r.endOdometer)}</div><div style="margin-left:auto"><small>Travelled</small>${km(r.distance)}</div></div>`).join(''),
  daily: (items, head) => {
    const far = Math.max(1, max(items.map((x) => x.r), 'distance'));
    return table(head.map((h, i) => (i ? h : 'Date')), items.map((x) =>
      tr(x.cells.map((c, i) => {
        if (i === 0) return x.r.startTime ? esc(longDay(x.r.startTime)) : '-';
        return x.keys[i] === 'dist' ? `${esc(c)}<div class="bar" style="width:${Math.round((100 * num(x.r.distance)) / far)}%"></div>` : esc(c);
      }))));
  },
  sensor: (items, head, { keys }) => {
    const key = keys.includes('level') ? 'level' : 'temp';
    return chart(items.map((x) => (x.v[key] === '-' ? NaN : x.v[key]))) + generic(items, head, 'dense');
  },
  status: (items, head) =>
    `<div class="cards">${items.map((x) =>
      `<div class="card">${x.cells.map((c, i) => `<small>${esc(head[i])}</small><b>${esc(c)}</b>`).join('')}</div>`).join('')}</div>`,
};

export function buildDocument({ title, subtitle = '', period = '', head = [], keys, groups = [], kind = 'route', user, accent = '#00bfda' }) {
  const safeKeys = Array.isArray(keys) && keys.length === head.length ? keys : head.map((_, i) => String(i));
  const layout = BODY[kind] || kind === 'summary' ? kind : 'route';
  const items = (g) =>
    g.body.map((cells, i) => ({ cells, keys: safeKeys, r: g.raw[i] || {}, v: Object.fromEntries(safeKeys.map((k, n) => [k, cells[n]])) }));
  const totals = (rows) =>
    `<div class="totals">${TOTALS[layout](rows).map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
  const section = (name, note, inner) => `<section><h2>${esc(name)}<small>${esc(note)}</small></h2>${inner}</section>`;
  const vehicles = groups.length === 1 ? groups[0].name : `${groups.length} vehicles`;

  let content;
  if (layout === 'summary') {
    const all = groups.flatMap((g) => g.raw);
    const far = Math.max(1, max(all, 'distance'));
    const rows = groups.flatMap((g) =>
      items(g).map((x) =>
        tr([`<b>${esc(g.name)}</b>`, ...x.cells.map((c, i) =>
          safeKeys[i] === 'dist' ? `${esc(c)}<div class="bar" style="width:${Math.round((100 * num(x.r.distance)) / far)}%"></div>` : esc(c))])));
    content = section('Fleet overview', `${groups.length} vehicles`, totals(all) + table(['Vehicle', ...head], rows));
  } else {
    content = groups
      .map((g) =>
        section(g.name, `${g.body.length} ${g.body.length === 1 ? 'record' : 'records'}`,
          g.body.length ? totals(g.raw) + BODY[layout](items(g), head, { limit: g.limit, keys: safeKeys }) : '<div class="empty">No data for this period</div>'))
      .join('');
  }

  const facts = [['Period', period], ['Vehicle', vehicles], ['Prepared by', user]]
    .filter(([, v]) => v)
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
    .join('');

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css(accent)}</style></head><body><div class="sheet">
<table class="frame"><thead><tr><td><div class="gap"></div></td></tr></thead><tfoot><tr><td><div class="gap"></div></td></tr></tfoot><tbody><tr><td>
<header><img src="${LOGO}" alt="TrackLink"><div class="made">Generated<br>${new Date().toLocaleString('en-GB')}</div></header>
<h1>${esc(title)}</h1>${subtitle && subtitle !== title ? `<p class="type">${esc(subtitle)}</p>` : ''}
<dl>${facts}</dl>${content}<footer>Confidential · TrackLink Fleet Management</footer>
</td></tr></tbody></table></div><button onclick="window.print()">Print or save PDF</button></body></html>`;
}

// The app's theme colour, so printed reports match the screen
export function themeAccent() {
  const style = getComputedStyle(document.documentElement);
  const value = (style.getPropertyValue('--tl-btn-accent') || style.getPropertyValue('--tl-accent')).trim();
  return /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([^;{}<>]*\))$/i.test(value) ? value : '#00bfda';
}

export function openDocument(win, html, print) {
  win.document.write(html);
  win.document.close();
  if (!print) return;
  const go = () => {
    win.focus();
    win.print();
  };
  const img = win.document.querySelector('img');
  if (!img || img.complete) go();
  else {
    img.onload = go;
    img.onerror = () => {
      img.remove();
      go();
    };
  }
}
