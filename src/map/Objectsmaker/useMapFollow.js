import { useCallback, useEffect, useRef } from 'react';
import {
  SELECT_ZOOM,
} from './mapPositionUtils';

const FOLLOW_CONFIG = {
  manualPauseMs: 8000, // after you drag the map
  wheelPauseMs: 1200, // while you wheel or pinch zoom
  zoomPauseMs: 400, // after any other zoom
  lockPx: 0,
  glideS: 0.16,
  snapPx: 36,
  minPanPx: 0.15,
};

const clamp = (value, min, max) =>
  Math.min(Math.max(value, min), max);

const getValidLatLng = (latLng) => {
  if (!latLng) return null;

  const lat = Number(
    Array.isArray(latLng) ? latLng[0] : latLng.lat,
  );

  const lng = Number(
    Array.isArray(latLng) ? latLng[1] : latLng.lng,
  );

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180 ||
    (lat === 0 && lng === 0)
  ) {
    return null;
  }

  return { lat, lng };
};

const updateMapCenter = (map, center) => {
  if (typeof map.moveCamera === 'function') {
    map.moveCamera({ center });
  } else {
    map.setCenter(center);
  }
};

export default function useMapFollow(
  map,
  selectedDeviceId,
  isFollowing = true,
) {
  const selectedRef = useRef(selectedDeviceId);
  const followingRef = useRef(isFollowing);

  const suspendedRef = useRef(false);
  const manualPauseUntilRef = useRef(0);

  const lastLatLngRef = useRef(null);
  const userInteractedRef = useRef(false);
  const lastFrameAtRef = useRef(0);

  selectedRef.current = selectedDeviceId;
  followingRef.current = isFollowing;

  const follow = useCallback((deviceId, latLng) => {
    if (
      !map ||
      selectedRef.current == null ||
      !followingRef.current ||
      String(deviceId) !== String(selectedRef.current)
    ) {
      return;
    }

    const target = getValidLatLng(latLng);
    if (!target) return;

    lastLatLngRef.current = [target.lat, target.lng];

    const now = performance.now();

    const dt = clamp(
      (now - (lastFrameAtRef.current || now)) / 1000,
      0.001,
      0.1,
    );

    lastFrameAtRef.current = now;

    if (
      suspendedRef.current ||
      now < manualPauseUntilRef.current
    ) {
      return;
    }

    const gMaps = window.google?.maps;
    const projection = map.getProjection?.();
    const center = map.getCenter?.();
    const zoom = map.getZoom?.();

    if (
      !projection ||
      !center ||
      !Number.isFinite(zoom) ||
      !gMaps?.LatLng ||
      !gMaps?.Point
    ) {
      return;
    }

    const worldTarget = projection.fromLatLngToPoint(
      new gMaps.LatLng(target.lat, target.lng),
    );

    const worldCenter = projection.fromLatLngToPoint(center);

    if (!worldTarget || !worldCenter) return;

    const scale = 2 ** zoom;

    const dx = (worldTarget.x - worldCenter.x) * scale;
    const dy = (worldTarget.y - worldCenter.y) * scale;

    const distance = Math.hypot(dx, dy);

    if (distance <= FOLLOW_CONFIG.lockPx) return;

    if (distance <= FOLLOW_CONFIG.snapPx) {
      updateMapCenter(map, new gMaps.LatLng(target.lat, target.lng));
      return;
    }

    const factor =
      1 - Math.exp(-dt / FOLLOW_CONFIG.glideS);

    const panX = dx * factor;
    const panY = dy * factor;

    if (
      Math.abs(panX) < FOLLOW_CONFIG.minPanPx &&
      Math.abs(panY) < FOLLOW_CONFIG.minPanPx
    ) {
      return;
    }

    const nextWorldCenter = new gMaps.Point(
      worldCenter.x + panX / scale,
      worldCenter.y + panY / scale,
    );

    const nextCenter = projection.fromPointToLatLng(
      nextWorldCenter,
    );

    if (nextCenter) {
      updateMapCenter(map, nextCenter);
    }
  }, [map]);

  const resume = useCallback(() => {
    suspendedRef.current = false;
    manualPauseUntilRef.current = 0;
    lastFrameAtRef.current = 0;
  }, []);

  const focusOn = useCallback((latLng) => {
    if (!map) return;

    const target = getValidLatLng(latLng);
    if (!target) return;

    suspendedRef.current = false;
    manualPauseUntilRef.current = 0;
    lastFrameAtRef.current = 0;

    lastLatLngRef.current = [target.lat, target.lng];

    const currentZoom = map.getZoom?.();
    const shouldZoom = !Number.isFinite(currentZoom) || currentZoom < SELECT_ZOOM - 0.5;

    if (typeof map.moveCamera === 'function') {
      map.moveCamera(shouldZoom ? { center: target, zoom: SELECT_ZOOM } : { center: target });
    } else {
      if (shouldZoom) map.setZoom(SELECT_ZOOM);
      map.setCenter(target);
    }
  }, [map]);

  const anchor = useCallback((latLng) => {
    const target = getValidLatLng(latLng);
    if (!target) return;

    lastLatLngRef.current = [target.lat, target.lng];
  }, []);

  useEffect(() => {
    if (
      !map ||
      !window.google?.maps?.event
    ) {
      return undefined;
    }

    const pauseFollowing = () => {
      userInteractedRef.current = true;
      suspendedRef.current = true;
    };

    const pauseFor = (ms) => {
      manualPauseUntilRef.current = Math.max(
        manualPauseUntilRef.current,
        performance.now() + ms,
      );
      lastFrameAtRef.current = 0;
    };

    const resumeAfterDrag = () => {
      suspendedRef.current = false;
      pauseFor(FOLLOW_CONFIG.manualPauseMs);
    };

    // Stop following as soon as the wheel or a second finger is used,
    // otherwise each camera update cancels the zoom half way.
    const onWheel = () => {
      userInteractedRef.current = true;
      pauseFor(FOLLOW_CONFIG.wheelPauseMs);
    };

    const onTouch = (event) => {
      if (event.touches.length > 1) onWheel();
    };

    const node = map.getDiv?.();
    const options = { capture: true, passive: true };
    node?.addEventListener('wheel', onWheel, options);
    node?.addEventListener('dblclick', onWheel, options);
    node?.addEventListener('touchstart', onTouch, options);
    node?.addEventListener('touchmove', onTouch, options);

    const listeners = [
      map.addListener('dragstart', pauseFollowing),
      map.addListener('dragend', resumeAfterDrag),
      map.addListener('zoom_changed', () =>
        pauseFor(FOLLOW_CONFIG.zoomPauseMs),
      ),
    ];

    return () => {
      node?.removeEventListener('wheel', onWheel, options);
      node?.removeEventListener('dblclick', onWheel, options);
      node?.removeEventListener('touchstart', onTouch, options);
      node?.removeEventListener('touchmove', onTouch, options);
      listeners.forEach((listener) =>
        window.google?.maps?.event?.removeListener?.(listener),
      );
    };
  }, [map]);

  useEffect(() => {
    lastFrameAtRef.current = 0;

    if (selectedDeviceId == null) {
      lastLatLngRef.current = null;
    }
  }, [selectedDeviceId]);

  return {
    follow,
    focusOn,
    resume,
    anchor,
    suspendedRef,
    userInteractedRef,
  };
}