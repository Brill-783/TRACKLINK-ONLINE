export const distance = (a, b) => {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
};

export const metersPerPixel = (lat, zoom) => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

export const parseArea = (area) => {
  const text = String(area || '');
  const n = (text.match(/-?\d+(\.\d+)?/g) || []).map(Number);
  if (text.startsWith('CIRCLE')) {
    return n.length === 3 ? { type: 'circle', center: { lat: n[0], lng: n[1] }, radius: n[2] } : null;
  }
  const path = [];
  for (let i = 0; i + 1 < n.length; i += 2) path.push({ lat: n[i], lng: n[i + 1] });
  if (text.startsWith('POLYGON') && path.length >= 3) return { type: 'polygon', path };
  if (text.startsWith('LINESTRING') && path.length >= 2) return { type: 'line', path };
  return null;
};

export const areaKm2 = (shape) => {
  if (shape.type === 'circle') return (Math.PI * shape.radius ** 2) / 1e6;
  if (shape.type !== 'polygon') return null;
  const { path } = shape;
  const k = 111.32 * Math.cos((path[0].lat * Math.PI) / 180);
  const sum = path.reduce((total, p, i) => {
    const q = path[(i + 1) % path.length];
    return total + p.lng * k * q.lat * 110.57 - q.lng * k * p.lat * 110.57;
  }, 0);
  return Math.abs(sum) / 2;
};

export const typeOf = (area) => (String(area || '').startsWith('CIRCLE') ? 'circle' : 'polygon');
