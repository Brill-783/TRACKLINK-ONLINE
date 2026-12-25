import { useCallback, useEffect, useRef } from 'react';
import { BRAND } from '../../brand';
import { MARKER_STATUS_COLORS } from './mapPositionUtils';

const CLUSTER_RADIUS = 80;
const NO_CLUSTER_ZOOM = 19;
const REFRESH_MS = 650;
const CELL_SIZE = CLUSTER_RADIUS;

const rad = (value) => (value * Math.PI) / 180;

const toPixel = ({ lat, lng }, zoom) => {
  const size = 256 * (2 ** zoom);
  const sinLat = Math.min(
    0.9999,
    Math.max(-0.9999, Math.sin(rad(lat))),
  );

  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * size,
  };
};

const arc = (radius) => {
  const diagonal = radius * Math.SQRT1_2;

  return `M ${30 - diagonal} ${30 + diagonal} A ${radius} ${radius} 0 1 1 ${30 + diagonal} ${30 + diagonal}`;
};

const bubbleSvg = (count) => {
  const color = BRAND?.primary || '#20AAB2';
  const outer = count < 10
    ? MARKER_STATUS_COLORS.moving
    : color;

  return `
    <svg
      width="60"
      height="60"
      viewBox="0 0 60 60"
      aria-hidden="true"
    >
      <path
        d="${arc(28)}"
        fill="none"
        stroke="${outer}"
        stroke-width="3"
      />
      <path
        d="${arc(21.5)}"
        fill="none"
        stroke="${color}"
        stroke-width="3"
      />
      <circle
        cx="30"
        cy="30"
        r="15"
        fill="${color}"
      />
      <text
        x="30"
        y="34.5"
        text-anchor="middle"
        fill="#fff"
        font-size="12.5"
        font-weight="700"
      >${count}</text>
    </svg>
  `;
};

const getKeepIds = (value) => {
  if (value instanceof Set) return new Set([...value].map(String));

  if (Array.isArray(value)) {
    return new Set(
      value.filter((id) => id != null).map(String),
    );
  }

  return new Set();
};

const getKeepIdsKey = (value) => [...getKeepIds(value)].sort().join('|');

/**
 * Connected-component clustering using a screen-pixel spatial grid.
 * This avoids comparing every vehicle against every other vehicle.
 */
const buildGroups = (items) => {
  const count = items.length;
  const parent = Array.from({ length: count }, (_, index) => index);
  const rank = new Uint8Array(count);
  const grid = new Map();

  const find = (value) => {
    let current = value;

    while (parent[current] !== current) {
      parent[current] = parent[parent[current]];
      current = parent[current];
    }

    return current;
  };

  const union = (a, b) => {
    let rootA = find(a);
    let rootB = find(b);

    if (rootA === rootB) return;

    if (rank[rootA] < rank[rootB]) {
      [rootA, rootB] = [rootB, rootA];
    }

    parent[rootB] = rootA;

    if (rank[rootA] === rank[rootB]) {
      rank[rootA] += 1;
    }
  };

  items.forEach((item, index) => {
    const cellX = Math.floor(item.pixel.x / CELL_SIZE);
    const cellY = Math.floor(item.pixel.y / CELL_SIZE);

    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const nearby = grid.get(`${cellX + dx}:${cellY + dy}`);

        if (!nearby) continue;

        nearby.forEach((otherIndex) => {
          const other = items[otherIndex];

          const distance = Math.hypot(
            item.pixel.x - other.pixel.x,
            item.pixel.y - other.pixel.y,
          );

          if (distance <= CLUSTER_RADIUS) {
            union(index, otherIndex);
          }
        });
      }
    }

    const key = `${cellX}:${cellY}`;

    if (!grid.has(key)) grid.set(key, []);

    grid.get(key).push(index);
  });

  const groups = new Map();

  items.forEach((item, index) => {
    const root = find(index);

    if (!groups.has(root)) groups.set(root, []);

    groups.get(root).push(item);
  });

  return [...groups.values()];
};

const createBubble = (map, onClick) => {
  const gMaps = window.google.maps;
  const el = document.createElement('button');

  el.type = 'button';
  el.className = 'tl-cluster';
  el.style.position = 'absolute';
  el.style.transform = 'translate(-50%, -50%)';
  el.style.padding = '0';
  el.style.border = '0';
  el.style.background = 'transparent';
  el.style.cursor = 'pointer';
  el.style.width = '60px';
  el.style.height = '60px';
  el.style.zIndex = '10';

  const bubble = {
    el,
    center: null,
    points: [],
    count: 0,
    overlay: null,
  };

  class ClusterOverlay extends gMaps.OverlayView {
    onAdd() {
      const panes = this.getPanes();

      if (panes?.overlayMouseTarget) {
        panes.overlayMouseTarget.appendChild(el);
        gMaps.OverlayView.preventMapHitsFrom(el);
      }
    }

    draw() {
      if (!bubble.center) return;

      const projection = this.getProjection();

      if (!projection) return;

      const point = projection.fromLatLngToDivPixel(
        new gMaps.LatLng(
          bubble.center.lat,
          bubble.center.lng,
        ),
      );

      if (!point) return;

      el.style.left = `${point.x}px`;
      el.style.top = `${point.y}px`;
    }

    onRemove() {
      el.remove();
    }
  }

  el.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick(bubble);
  });

  bubble.overlay = new ClusterOverlay();

  return bubble;
};

export default function useVehicleCluster({
  map,
  markersRef,
  tails,
  enabled,
  keepIds,
  version,
  onClusterClick,
}) {
  const bubblesRef = useRef(new Map());
  const latest = useRef({});
  const frameRef = useRef(null);

  latest.current = {
    enabled,
    keepIds,
    onClusterClick,
  };

  const setMarkerClustered = useCallback(
    (id, marker, clustered) => {
      marker?.getElement?.()?.classList.toggle(
        'clustered',
        clustered,
      );

      tails?.setHidden?.(id, clustered);
    },
    [tails],
  );

  const clearMarkerClustering = useCallback(() => {
    markersRef.current.forEach((marker, id) => {
      setMarkerClustered(id, marker, false);
    });
  }, [markersRef, setMarkerClustered]);

  const removeBubbles = useCallback(() => {
    bubblesRef.current.forEach((bubble) => {
      bubble.overlay?.setMap(null);
    });

    bubblesRef.current.clear();
  }, []);

  const zoomInto = useCallback(
    (bubble) => {
      if (!map || !window.google?.maps) return;

      latest.current.onClusterClick?.();

      const gMaps = window.google.maps;
      const bounds = new gMaps.LatLngBounds();

      bubble.points.forEach((point) => {
        bounds.extend(
          new gMaps.LatLng(point.lat, point.lng),
        );
      });

      const before = map.getZoom() || 0;

      const identical = bubble.points.every(
        (point) =>
          point.lat === bubble.points[0].lat &&
          point.lng === bubble.points[0].lng,
      );

      if (identical) {
        map.setZoom(Math.min(before + 2, NO_CLUSTER_ZOOM));
        return;
      }

      map.fitBounds(bounds, 60);

      gMaps.event.addListenerOnce(map, 'idle', () => {
        const currentZoom = map.getZoom() || before;

        if (currentZoom > NO_CLUSTER_ZOOM) {
          map.setZoom(NO_CLUSTER_ZOOM);
        } else if (currentZoom <= before) {
          map.setZoom(
            Math.min(before + 2, NO_CLUSTER_ZOOM),
          );
        }
      });
    },
    [map],
  );

  const regroup = useCallback(() => {
    if (!map || !window.google?.maps?.OverlayView) return;

    const zoom = map.getZoom?.();

    if (!Number.isFinite(zoom)) return;

    const { enabled: isEnabled, keepIds: keep } = latest.current;
    const kept = getKeepIds(keep);

    const shouldCluster =
      isEnabled !== false && zoom < NO_CLUSTER_ZOOM;

    const items = [];

    markersRef.current.forEach((marker, id) => {
      const position = marker?.getLatLng?.();

      if (!position) {
        setMarkerClustered(id, marker, false);
        return;
      }

      const solo = !shouldCluster || kept.has(String(id));

      items.push({
        id,
        marker,
        position: {
          lat: position.lat,
          lng: position.lng,
        },
        pixel: shouldCluster
          ? toPixel(position, zoom)
          : null,
        solo,
      });
    });

    const clusterable = items.filter((item) => !item.solo);
    const soloItems = items.filter((item) => item.solo);

    const groups = shouldCluster
      ? [
          ...buildGroups(clusterable),
          ...soloItems.map((item) => [item]),
        ]
      : items.map((item) => [item]);

    const used = new Set();

    groups.forEach((group) => {
      const count = group.length;
      const clustered = count >= 2;

      group.forEach((item) => {
        setMarkerClustered(item.id, item.marker, clustered);
      });

      if (!clustered) return;

      const key = String(group[0].id);
      used.add(key);

      let bubble = bubblesRef.current.get(key);

      if (!bubble) {
        bubble = createBubble(map, zoomInto);
        bubblesRef.current.set(key, bubble);
        bubble.overlay.setMap(map);
      }

      bubble.points = group.map((item) => item.position);
      const center = {
        lat:
          group.reduce((sum, item) => sum + item.position.lat, 0) /
          count,
        lng:
          group.reduce((sum, item) => sum + item.position.lng, 0) /
          count,
      };

      if (bubble.count !== count) {
        bubble.count = count;
        bubble.el.innerHTML = bubbleSvg(count);
        bubble.el.setAttribute(
          'aria-label',
          `${count} vehicles grouped together. Click to zoom in.`,
        );
      }

      if (
        bubble.center?.lat !== center.lat ||
        bubble.center?.lng !== center.lng
      ) {
        bubble.center = center;
        bubble.overlay.draw();
      }
    });

    bubblesRef.current.forEach((bubble, key) => {
      if (used.has(key)) return;

      bubble.overlay.setMap(null);
      bubblesRef.current.delete(key);
    });
  }, [
    map,
    markersRef,
    setMarkerClustered,
    zoomInto,
  ]);

  const scheduleRegroup = useCallback(() => {
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      regroup();
    });
  }, [regroup]);

  const keepIdsKey = getKeepIdsKey(keepIds);

  useEffect(() => {
    scheduleRegroup();
  }, [
    scheduleRegroup,
    enabled,
    version,
    keepIdsKey,
  ]);

  useEffect(() => {
    if (!map) return undefined;

    // 'idle' fires once after a zoom or drag ends, so gestures stay smooth.
    const idleListener = map.addListener(
      'idle',
      scheduleRegroup,
    );

    const timer = window.setInterval(
      scheduleRegroup,
      REFRESH_MS,
    );

    scheduleRegroup();

    return () => {
      idleListener.remove();

      window.clearInterval(timer);

      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }

      clearMarkerClustering();
      removeBubbles();
    };
  }, [
    map,
    scheduleRegroup,
    clearMarkerClustering,
    removeBubbles,
  ]);
}