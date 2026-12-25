import './objectMarkers.css';
import { cleanAddressText, escapeHtml, MARKER_STATUS_COLORS } from './mapPositionUtils';
import {
  DEFAULT_MARKER_KEY,
  MARKER_IMAGES,
  MARKER_MAX_PX,
  MARKER_SCALE,
} from '../../pages/objects/markerIcons';

const FALLBACK_COLOR = MARKER_STATUS_COLORS.offline;
const ARROW_PATH = 'M12 1.5 L19.5 22.5 L12 18 L4.5 22.5 Z';
const ARROW_SIZE = 34;
const REDRAW_MS = 5000;

const IMAGE_BY_KEY = new Map(
  (Array.isArray(MARKER_IMAGES) ? MARKER_IMAGES : []).map((item) => [item.key, item]),
);

// ONE timer for every marker (instead of one timer per marker).
const liveMarkers = new Set();
let redrawTimer = null;

const redrawAll = () => {
  if (typeof document !== 'undefined' && document.hidden) return;
  liveMarkers.forEach((parts) => parts.forceDraw?.());
};

const trackMarker = (parts) => {
  liveMarkers.add(parts);
  if (redrawTimer == null) redrawTimer = setInterval(redrawAll, REDRAW_MS);
};

const untrackMarker = (parts) => {
  liveMarkers.delete(parts);
  if (liveMarkers.size === 0 && redrawTimer != null) {
    clearInterval(redrawTimer);
    redrawTimer = null;
  }
};

const resolveMarkerKey = (iconKey) => {
  if (!iconKey || typeof iconKey !== 'string') return DEFAULT_MARKER_KEY;
  const clean = iconKey.trim().toLowerCase();
  if (clean === DEFAULT_MARKER_KEY) return DEFAULT_MARKER_KEY;
  return IMAGE_BY_KEY.has(clean) ? clean : DEFAULT_MARKER_KEY;
};

const getScaledImageSize = (imgDef) => {
  const rawW = Number(imgDef?.w) || 24;
  const rawH = Number(imgDef?.h) || 24;
  let w = rawW * MARKER_SCALE;
  let h = rawH * MARKER_SCALE;
  const longest = Math.max(w, h);
  if (longest > MARKER_MAX_PX) {
    const ratio = MARKER_MAX_PX / longest;
    w *= ratio;
    h *= ratio;
  }
  return {
    width: Math.max(14, Math.round(w)),
    height: Math.max(14, Math.round(h)),
  };
};

const arrowSvg = (color) => `
  <svg
    class="tl-vehicle-arrow-svg"
    width="${ARROW_SIZE}"
    height="${ARROW_SIZE}"
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    style="display:block;width:34px;height:34px;transform-origin:50% 50%;"
  >
    <path
      class="tl-vehicle-arrow-path"
      d="${ARROW_PATH}"
      fill="${escapeHtml(color || FALLBACK_COLOR)}"
      stroke="none"
    />
  </svg>
`;

const markerGraphicHtml = ({ iconKey, color }) => {
  const resolvedKey = resolveMarkerKey(iconKey);
  if (resolvedKey === DEFAULT_MARKER_KEY) {
    return arrowSvg(color);
  }
  const imgDef = IMAGE_BY_KEY.get(resolvedKey);
  if (!imgDef?.src) {
    return arrowSvg(color);
  }
  const { width, height } = getScaledImageSize(imgDef);
  return `
    <img
      class="tl-vehicle-custom-icon"
      src="${escapeHtml(imgDef.src)}"
      alt="${escapeHtml(imgDef.label || resolvedKey)}"
      draggable="false"
      style="display:block;width:${width}px;height:${height}px;object-fit:contain;transform-origin:50% 50%;filter:drop-shadow(0 1px 2px rgba(15,23,42,0.35));"
    />
  `;
};

const speedValue = (speedKph) => {
  const value = Number(speedKph);
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
};

const speedText = (speedKph) => `(${speedValue(speedKph)} kph)`;

const buildIconHtml = ({ name, speedKph, color, iconKey }) => `
  <div
    class="tl-marker-interactive-container"
    style="--marker-status-color:${escapeHtml(color || FALLBACK_COLOR)};"
  >
    <div class="tl-vehicle-label-anchor">
      <div class="tl-vehicle-unified-label">
        <span class="tl-vehicle-status-dot" aria-hidden="true"></span>
        <span class="tl-vehicle-name">
          ${escapeHtml(name || '')}
        </span>
        <span class="tl-vehicle-speed">
          ${escapeHtml(speedText(speedKph))}
        </span>
      </div>
    </div>
    <div class="tl-arrow-rotation-container">
      ${markerGraphicHtml({ iconKey, color })}
    </div>
  </div>
`;

const normalizeRotation = (rotation) => {
  const num = Number(rotation);
  return Number.isFinite(num) ? ((num % 360) + 360) % 360 : 0;
};

const applyRotation = (parts, rotation) => {
  const value = normalizeRotation(rotation);
  if (parts.rotationApplied && Math.abs(value - parts.rotation) < 0.01) {
    return;
  }
  parts.rotation = value;
  parts.rotationApplied = true;
  if (parts.rotor) {
    parts.rotor.style.transformOrigin = '50% 50%';
    parts.rotor.style.transform = `rotate(${value.toFixed(2)}deg)`;
  }
};

const readCoordinates = (latLng) => {
  if (Array.isArray(latLng)) {
    const lat = Number(latLng[0]);
    const lng = Number(latLng[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
    return null;
  }
  if (latLng && typeof latLng === 'object') {
    const lat = Number(typeof latLng.lat === 'function' ? latLng.lat() : latLng.lat);
    const lng = Number(typeof latLng.lng === 'function' ? latLng.lng() : latLng.lng ?? latLng.lon);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
  }
  return null;
};

export const createVehicleMarker = (mapInstance, options = {}) => {
  const gMaps = window.google?.maps;
  if (!mapInstance || !gMaps?.OverlayView || !options.latLng) {
    return null;
  }

  const {
    latLng,
    name = '',
    speedKph = 0,
    color = FALLBACK_COLOR,
    rotation = 0,
    address = '',
    showLabel = true,
    iconKey = DEFAULT_MARKER_KEY,
    onClick,
  } = options;

  const coordinates = readCoordinates(latLng);
  if (!coordinates) return null;
  const { lat, lng } = coordinates;

  const resolvedAddress = cleanAddressText(address);
  const resolvedIconKey = resolveMarkerKey(iconKey);

  const root = document.createElement('div');
  root.className = `tl-gmap-marker-root${showLabel ? '' : ' labels-off'}`;
  root.innerHTML = buildIconHtml({ name, speedKph, color, iconKey: resolvedIconKey });

  const parts = {
    map: mapInstance,
    overlay: null,
    root,
    container: root.querySelector('.tl-marker-interactive-container'),
    label: root.querySelector('.tl-vehicle-unified-label'),
    dotEl: root.querySelector('.tl-vehicle-status-dot'),
    nameEl: root.querySelector('.tl-vehicle-name'),
    speedEl: root.querySelector('.tl-vehicle-speed'),
    rotor: root.querySelector('.tl-arrow-rotation-container'),
    lat,
    lng,
    name,
    address: resolvedAddress,
    speed: speedText(speedKph),
    color,
    iconKey: resolvedIconKey,
    rotation: 0,
    rotationApplied: false,
    onClick,
    handleClick: null,
    listeners: new Set(),
    lastDrawTime: 0,
    drawScheduled: false,
    pendingLat: lat,
    pendingLng: lng,
    rafId: null,
    forceDraw: null,
  };

  class VehicleOverlay extends gMaps.OverlayView {
    onAdd() {
      const panes = this.getPanes();
      const targetPane = panes?.overlayMouseTarget || panes?.overlayLayer;
      if (targetPane && !root.parentNode) {
        targetPane.appendChild(root);
      }
      root.style.opacity = '1';
      root.style.visibility = 'visible';
    }

    draw() {
      parts.drawScheduled = false;
      const projection = this.getProjection();
      if (!projection) return;

      const point = projection.fromLatLngToDivPixel(
        new gMaps.LatLng(parts.pendingLat, parts.pendingLng),
      );
      if (!point) return;

      root.style.transform = `translate3d(${point.x.toFixed(2)}px, ${point.y.toFixed(2)}px, 0)`;
      parts.lastDrawTime = performance.now();
    }

    onRemove() {
      root.remove();
    }
  }

  const overlay = new VehicleOverlay();
  parts.overlay = overlay;
  overlay.setMap(mapInstance);

  const forceDraw = () => {
    if (parts.overlay && !parts.drawScheduled) {
      parts.drawScheduled = true;
      parts.rafId = requestAnimationFrame(() => {
        parts.rafId = null;
        if (parts.overlay) {
          parts.overlay.draw();
        } else {
          parts.drawScheduled = false;
        }
      });
    }
  };
  parts.forceDraw = forceDraw;
  trackMarker(parts);

  parts.cleanup = () => {
    untrackMarker(parts);
    if (parts.rafId != null) {
      cancelAnimationFrame(parts.rafId);
      parts.rafId = null;
    }
    parts.drawScheduled = false;
    parts.forceDraw = null;
  };

  const handleClick = (event) => {
    event.stopPropagation();
    parts.onClick?.({ lat: parts.lat, lng: parts.lng, address: parts.address });
  };
  parts.handleClick = handleClick;
  parts.container?.addEventListener('click', handleClick);

  applyRotation(parts, rotation);
  forceDraw();

  return {
    _tl: parts,
    getLatLng: () => ({ lat: parts.lat, lng: parts.lng }),
    getAddress: () => parts.address,
    getElement: () => parts.root,
    forceDraw,
    subscribe: (listener) => {
      if (typeof listener !== 'function') return () => {};
      parts.listeners.add(listener);
      return () => {
        parts.listeners.delete(listener);
      };
    },
  };
};

export const setVehicleLatLng = (marker, latLng) => {
  const parts = marker?._tl;
  const coordinates = readCoordinates(latLng);
  if (!parts || !coordinates) return;

  // Same spot as before: nothing to draw.
  if (coordinates.lat === parts.lat && coordinates.lng === parts.lng) return;

  parts.pendingLat = coordinates.lat;
  parts.pendingLng = coordinates.lng;
  parts.lat = coordinates.lat;
  parts.lng = coordinates.lng;

  if (parts.overlay) {
    parts.overlay.draw();
  }

  parts.listeners.forEach((listener) => {
    try {
      listener(parts.lat, parts.lng);
    } catch (error) {
      console.error('TrackLink: marker listener failed:', error);
    }
  });
};

export const setVehicleRotation = (marker, rotation) => {
  const parts = marker?._tl;
  if (!parts) return;
  applyRotation(parts, rotation);
};

export const setVehicleLabelVisible = (marker, visible) => {
  const parts = marker?._tl;
  if (!parts?.root) return;
  parts.root.classList.toggle('labels-off', !visible);
};

export const setVehicleSelected = (marker, selected) => {
  const parts = marker?._tl;
  if (!parts?.root) return;
  parts.root.classList.toggle('active-selected', Boolean(selected));
};

export const setVehiclePopupOpen = (marker, open) => {
  const parts = marker?._tl;
  if (!parts?.root) return;
  parts.root.classList.toggle('popup-open', Boolean(open));
};

export const updateVehicleContent = (marker, telemetry = {}) => {
  const parts = marker?._tl;
  if (!parts) return;

  if (telemetry.name !== undefined) {
    parts.name = telemetry.name || '';
    if (parts.nameEl) parts.nameEl.textContent = parts.name;
  }
  if (telemetry.address !== undefined) {
    parts.address = cleanAddressText(telemetry.address);
  }
  if (telemetry.speedKph !== undefined) {
    parts.speed = speedText(telemetry.speedKph);
    if (parts.speedEl) parts.speedEl.textContent = parts.speed;
  }

  const color = telemetry.color || parts.color;
  const nextIconKey = telemetry.iconKey !== undefined
    ? resolveMarkerKey(telemetry.iconKey)
    : parts.iconKey;

  if (nextIconKey !== parts.iconKey && parts.rotor) {
    parts.iconKey = nextIconKey;
    parts.rotor.innerHTML = markerGraphicHtml({ iconKey: nextIconKey, color });
    parts.rotationApplied = false;
    applyRotation(parts, parts.rotation);
  }

  parts.color = color;
  parts.container?.style.setProperty('--marker-status-color', color);
  if (parts.dotEl) parts.dotEl.style.backgroundColor = color;
  parts.rotor?.querySelectorAll('.tl-vehicle-arrow-path').forEach((el) => el.setAttribute('fill', color));

  if (parts.overlay) {
    parts.overlay.draw();
  }
};

export const removeVehicleMarker = (marker) => {
  const parts = marker?._tl;
  if (!parts) return;

  if (parts.cleanup) {
    parts.cleanup();
  }

  if (parts.handleClick) {
    parts.container?.removeEventListener('click', parts.handleClick);
    parts.handleClick = null;
  }
  parts.onClick = null;
  parts.listeners?.clear?.();

  try {
    parts.overlay?.setMap?.(null);
  } catch (error) {
    console.warn('TrackLink: could not detach overlay.', error);
  }

  try {
    parts.root?.remove?.();
  } catch (error) {
    console.warn('TrackLink: could not remove marker.', error);
  }

  marker._tl = null;
};