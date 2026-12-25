const fixed = (v, d = 2) => {
  if (v === null || v === undefined || v === '') return '-';
  const n = Number(v);
  return Number.isNaN(n) ? '-' : n.toFixed(d);
};

export const reportFormat = {
  date: (v) =>
    v
      ? new Date(v).toLocaleString('en-GB', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '-',
  km: (v) => `${fixed((Number(v) || 0) / 1000)} km`,
  speed: (v) => `${fixed((Number(v) || 0) * 1.852, 0)} km/h`,
  duration: (ms) => {
    const totalMin = Math.max(0, Math.round((Number(ms) || 0) / 60000));
    return `${Math.floor(totalMin / 60)}h ${totalMin % 60}m`;
  },
  hours: (ms) => `${fixed(Math.max(0, Number(ms) || 0) / 3600000)} h`,
  num: (v) => fixed(v),
  text: (v) => (v === null || v === undefined || v === '' ? '-' : String(v)),
};