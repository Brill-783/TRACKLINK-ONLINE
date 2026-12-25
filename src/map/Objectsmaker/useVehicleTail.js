import { useCallback, useEffect, useMemo, useRef } from 'react';

const TAIL_COLOR = '#1FA83C';

const JUMP_RESET_M = 2500;
const RECORD_M = 10;
const BUDGET_M = 900;
const MAX_POINTS = 200;
const METERS_PER_DEGREE = 111320;

const toRad = (deg) => (deg * Math.PI) / 180;

const metersBetween = (lat1, lng1, lat2, lng2) => {
  const cosLat = Math.max(
    Math.cos(toRad((lat1 + lat2) / 2)),
    0.01,
  );

  return Math.hypot(
    (lat2 - lat1) * METERS_PER_DEGREE,
    (lng2 - lng1) * METERS_PER_DEGREE * cosLat,
  );
};

const isValidPoint = (lat, lng) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  Math.abs(lat) <= 90 &&
  Math.abs(lng) <= 180 &&
  !(lat === 0 && lng === 0);

const readPoint = (latLng) => {
  const lat = Number(
    Array.isArray(latLng) ? latLng[0] : latLng?.lat,
  );

  const lng = Number(
    Array.isArray(latLng) ? latLng[1] : latLng?.lng,
  );

  return isValidPoint(lat, lng) ? { lat, lng } : null;
};

const SVG_NS = 'http://www.w3.org/2000/svg';

// The tail is our own SVG overlay, painted the same way and at the same moment as the
// vehicle arrow. A google.maps.Polyline repaints on its own schedule and falls behind.
const createTailOverlay = (map, entry) => {
  const gMaps = window.google.maps;

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '1');
  svg.setAttribute('height', '1');
  svg.style.cssText =
    'position:absolute;left:0;top:0;overflow:visible;pointer-events:none;';

  const line = document.createElementNS(SVG_NS, 'polyline');
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke-width', '4');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(line);

  class TailOverlay extends gMaps.OverlayView {
    onAdd() {
      this.getPanes()?.overlayLayer?.appendChild(svg);
    }

    // Google calls this after zooming; we call it on every animation frame.
    draw() {
      const projection = this.getProjection();
      if (!projection) return;

      const tip = entry.liveTip || entry.head;
      const path = tip ? [...entry.points, tip] : entry.points;

      const pixels = path.map(({ lat, lng }) => {
        const p = projection.fromLatLngToDivPixel(new gMaps.LatLng(lat, lng));
        return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
      });

      line.setAttribute('stroke', entry.color);
      line.setAttribute('points', pixels.join(' '));
    }

    onRemove() {
      svg.remove();
    }
  }

  const overlay = new TailOverlay();
  overlay.setMap(map);
  return overlay;
};

const trimToBudget = (points) => {
  let total = 0;
  let keepFrom = points.length - 1;

  for (let i = points.length - 1; i > 0; i -= 1) {
    total += metersBetween(
      points[i - 1].lat,
      points[i - 1].lng,
      points[i].lat,
      points[i].lng,
    );

    if (total > BUDGET_M) break;

    keepFrom = i - 1;
  }

  // Never trim down to a single point, or the tail disappears.
  keepFrom = Math.min(keepFrom, Math.max(0, points.length - 2));

  if (keepFrom > 0) {
    points.splice(0, keepFrom);
  }

  if (points.length > MAX_POINTS) {
    points.splice(0, points.length - MAX_POINTS);
  }
};

export default function useVehicleTail(map) {
  const enabledRef = useRef(true);
  const entriesRef = useRef(new Map());

  const getEntry = useCallback((id) => {
    let entry = entriesRef.current.get(id);

    if (!entry) {
      entry = {
        points: [],
        head: null,
        liveTip: null,
        overlay: null,
        color: TAIL_COLOR,
        hidden: false,
      };

      entriesRef.current.set(id, entry);
    }

    return entry;
  }, []);

  const disposeEntry = useCallback((entry) => {
    entry.overlay?.setMap(null);

    entry.overlay = null;
    entry.points = [];
    entry.head = null;
    entry.liveTip = null;
  }, []);

  const drawEntry = useCallback((entry) => {
    if (!map || !window.google?.maps?.OverlayView) return;

    if (!enabledRef.current || entry.hidden) {
      entry.overlay?.setMap(null);
      entry.overlay = null;
      return;
    }

    if (!entry.points.length) return;

    // A new overlay draws itself once Google has added it to the map.
    if (!entry.overlay) {
      entry.overlay = createTailOverlay(map, entry);
      return;
    }

    entry.overlay.draw();
  }, [map]);

  const removeVehicle = useCallback((id) => {
    const entry = entriesRef.current.get(id);

    if (entry) {
      disposeEntry(entry);
      entriesRef.current.delete(id);
    }
  }, [disposeEntry]);

  const clear = useCallback(() => {
    entriesRef.current.forEach(disposeEntry);
    entriesRef.current.clear();
  }, [disposeEntry]);

  const seed = useCallback((id, latLng) => {
    if (id === undefined || id === null) return;

    const point = readPoint(latLng);

    if (!point) return;

    const entry = getEntry(id);

    entry.points = [{ ...point }];
    entry.head = { ...point };
    entry.liveTip = { ...point };

    drawEntry(entry);
  }, [getEntry, drawEntry]);

  const setColor = useCallback((id, color) => {
    const entry = getEntry(id);

    entry.color = color || TAIL_COLOR;
    entry.overlay?.draw();
  }, [getEntry]);

  const setEnabled = useCallback((enabled) => {
    enabledRef.current = Boolean(enabled);
    entriesRef.current.forEach(drawEntry);
  }, [drawEntry]);

  // Used by clustering: hide the trail of a grouped unit but keep its history.
  const setHidden = useCallback((id, hidden) => {
    const entry = entriesRef.current.get(id);
    if (!entry || Boolean(entry.hidden) === hidden) return;
    entry.hidden = hidden;
    drawEntry(entry);
  }, [drawEntry]);

  const updatePosition = useCallback((id, latLng) => {
    if (!map || id === undefined || id === null) {
      return;
    }

    const point = readPoint(latLng);

    if (!point) return;

    const entry = getEntry(id);

    if (!entry.head) {
      entry.points = [{ ...point }];
      entry.head = { ...point };
      entry.liveTip = { ...point };

      drawEntry(entry);
      return;
    }

    const distanceFromHead = metersBetween(
      entry.head.lat,
      entry.head.lng,
      point.lat,
      point.lng,
    );

    // Reset the trail after an unusually large GPS jump.
    if (distanceFromHead > JUMP_RESET_M) {
      entry.points = [{ ...point }];
      entry.head = { ...point };
      entry.liveTip = { ...point };

      drawEntry(entry);
      return;
    }

    entry.liveTip = { ...point };
    entry.head = { ...point };

    const last =
      entry.points[entry.points.length - 1];

    // Record history at controlled intervals.
    if (
      !last ||
      metersBetween(
        last.lat,
        last.lng,
        point.lat,
        point.lng,
      ) >= RECORD_M
    ) {
      entry.points.push({ ...point });

      trimToBudget(entry.points);
    }

    drawEntry(entry);
  }, [map, getEntry, drawEntry]);

  const onFrame = useCallback((id, latLng) => {
    if (!enabledRef.current) return;

    updatePosition(id, latLng);
  }, [updatePosition]);

  const onMove = useCallback((id, latLng) => {
    updatePosition(id, latLng);
  }, [updatePosition]);

  useEffect(() => () => {
    clear();
  }, [clear]);

  return useMemo(() => ({
    onMove,
    onFrame,
    setEnabled,
    setColor,
    setHidden,
    seed,
    remove: removeVehicle,
    clear,
  }), [
    onMove,
    onFrame,
    setEnabled,
    setColor,
    setHidden,
    seed,
    removeVehicle,
    clear,
  ]);
}