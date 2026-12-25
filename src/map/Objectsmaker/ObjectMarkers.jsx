import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useMap } from '../MapView';
import { devicesActions } from '../../store';
import { DEFAULT_MARKER_KEY } from '../../pages/objects/markerIcons';
import { getDeviceName } from '../../pages/objects/deviceName';
import { getNowMs } from '../../pages/objects/liveUnits';
import {
  DEFAULT_PACKET_INTERVAL_MS,
  INITIAL_FIT_MAX_ZOOM,
  MARKER_STATUS_COLORS,
  TELEPORT_THRESHOLD_METERS,
  calculateHaversineDistance,
  cleanAddressText,
  evaluateMarkerState,
  getShortestAngleDelta,
  normalizeDeviceId,
} from './mapPositionUtils';
import {
  createVehicleMarker,
  removeVehicleMarker,
  setVehicleLabelVisible,
  setVehiclePopupOpen,
  setVehicleRotation,
  setVehicleSelected,
  updateVehicleContent,
} from './VehicleMarker';
import VehiclePopupCard from './VehiclePopupCard';
import useLatestPositions, { pickStoreDevices } from './useLatestPositions';
import useMapFollow from './useMapFollow';
import useMarkerAnimator from './useMarkerAnimator';
import useVehicleTail from './useVehicleTail';
import useVehicleCluster from './useVehicleCluster';

const MAX_GLIDE_MS = 90000;
const MIN_GLIDE_MS = 200;
const FALLBACK_GLIDE_MS = 5000;
const STATUS_REFRESH_MS = 15000;
const LABEL_MIN_ZOOM = 0;

const EMPTY_LIST = [];
const EMPTY_DEVICE = Object.freeze({ attributes: Object.freeze({}) });

const isCleanVehicleCoordinate = (lat, lng, gpsTimestamp) => {
  if (!Number.isFinite(gpsTimestamp) || gpsTimestamp <= 0) return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return false;
  if (nLat === 0 && nLng === 0) return false;
  if (Math.abs(nLat) > 90 || Math.abs(nLng) > 180) return false;
  return true;
};

const getItemId = (item) => {
  if (!item || typeof item !== 'object') return null;
  return item.id ?? item.deviceId ?? item.objectId ?? item.unitId ?? null;
};

const toList = (source) => {
  if (!source) return EMPTY_LIST;
  if (Array.isArray(source)) return source;
  if (typeof source === 'object') return Object.values(source);
  return EMPTY_LIST;
};

const resolveMarkerIconKey = (device, position) => {
  const candidates = [
    device?.attributes?.mapMarker,
    device?.mapMarker,
    device?.category,
    device?.markerKey,
    device?.markerIcon,
    device?.marker,
    device?.icon,
    device?.attributes?.markerKey,
    device?.attributes?.markerIcon,
    device?.attributes?.marker,
    device?.attributes?.icon,
    position?.attributes?.markerKey,
    position?.attributes?.markerIcon,
    position?.attributes?.marker,
    position?.attributes?.icon,
  ];
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim()) {
      return val.trim().toLowerCase();
    }
  }
  return DEFAULT_MARKER_KEY;
};

const getTelemetryFromPosition = (position = {}, device = {}, now = getNowMs()) => {
  const evalState = evaluateMarkerState(position, device, now);
  const speedKph = evalState.speedKph;

  const rawCourse = Number(position?.course ?? position?.attributes?.course);
  const hasEffectiveCourse =
    evalState.status === 'moving' && Number.isFinite(rawCourse) && speedKph > 1;
  const effectiveCourse = hasEffectiveCourse ? ((rawCourse % 360) + 360) % 360 : 0;
  const rawRotation = Number.isFinite(rawCourse) ? ((rawCourse % 360) + 360) % 360 : 0;

  return {
    visible: evalState.visible,
    name: getDeviceName(device, position),
    iconKey: resolveMarkerIconKey(device, position),
    speedKph,
    status: evalState.status,
    color: evalState.color,
    address: cleanAddressText(position?.address),
    initialRotation: rawRotation,
    rawRotation,
    effectiveCourse,
    hasEffectiveCourse,
    gpsTimestamp: evalState.gpsTimestamp,
  };
};

const ObjectMarkers = ({
  map: mapProp = null,
  devices = EMPTY_LIST,
  positions = EMPTY_LIST,
  selectedId,
  isFollowing = true,
  showMarkers = true,
  showLabels = true,
  showTails = true,
  showCluster = true,
  onSelect,
  focusToken = 0,
}) => {
  const dispatch = useDispatch();
  const mapContext = useMap() || {};
  const map = mapProp || mapContext.map || null;

  // One subscription to the fullest devices collection (not three whole slices).
  const storeSource = useSelector(pickStoreDevices);

  // id -> device. Built only when the devices change, so every lookup is instant.
  const deviceIndex = useMemo(() => {
    const index = new Map();
    const add = (dev) => {
      const rawId = getItemId(dev);
      if (rawId == null) return;
      const key = String(normalizeDeviceId(rawId) ?? rawId);
      const prev = index.get(key);
      index.set(
        key,
        prev
          ? { ...prev, ...dev, attributes: { ...(prev.attributes || {}), ...(dev.attributes || {}) } }
          : dev,
      );
    };
    toList(storeSource).forEach(add);
    // Devices passed in by the page win over the store.
    toList(devices).forEach(add);
    return index;
  }, [storeSource, devices]);

  const deviceIndexRef = useRef(deviceIndex);
  deviceIndexRef.current = deviceIndex;

  const [popupOpenId, setPopupOpenId] = useState(null);
  const [statusTick, setStatusTick] = useState(0);

  const markersRef = useRef(new Map());
  const selectedMarkerRef = useRef(null);
  const selectedIdRef = useRef(selectedId);
  const showLabelsRef = useRef(showLabels);
  const onSelectRef = useRef(onSelect);
  const isFollowingRef = useRef(isFollowing);
  const popupOpenIdRef = useRef(popupOpenId);
  const signaturesRef = useRef(new Map());
  const hasFitAllUnitsRef = useRef(false);
  const labelsZoomOkRef = useRef(true);
  const visibleRef = useRef(EMPTY_LIST);

  selectedIdRef.current = selectedId;
  showLabelsRef.current = showLabels;
  onSelectRef.current = onSelect;
  isFollowingRef.current = isFollowing;
  popupOpenIdRef.current = popupOpenId;

  const getMergedDevice = useCallback((id, fallbackRawDevice = null) => {
    const index = deviceIndexRef.current;
    const current = index.get(String(normalizeDeviceId(id) ?? id)) || index.get(String(id)) || null;
    if (!current) return fallbackRawDevice || EMPTY_DEVICE;
    return {
      ...(fallbackRawDevice || {}),
      ...current,
      attributes: {
        ...(fallbackRawDevice?.attributes || {}),
        ...(current.attributes || {}),
      },
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setStatusTick((current) => current + 1);
    }, STATUS_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const allLatestPositions = useLatestPositions(positions);

  // Visible units only. If the visible set is identical, keep the same array so the
  // heavy marker effect below does not run again for nothing.
  const latestPositions = useMemo(() => {
    const now = getNowMs();
    const next = allLatestPositions.filter((position) => {
      const id = normalizeDeviceId(position.deviceId);
      const device = getMergedDevice(id, position.rawDevice);
      return evaluateMarkerState(position, device, now).visible;
    });
    const prev = visibleRef.current;
    if (prev.length === next.length && next.every((item, i) => item === prev[i])) {
      return prev;
    }
    visibleRef.current = next;
    return next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allLatestPositions, deviceIndex, statusTick, getMergedDevice]);

  const latestPositionsRef = useRef(latestPositions);
  latestPositionsRef.current = latestPositions;

  const { follow, focusOn, userInteractedRef } = useMapFollow(map, selectedId, isFollowing);
  const tails = useVehicleTail(map);

  const handleFrame = useCallback(
    (id, latLng) => {
      follow(id, latLng);
      tails.onFrame?.(id, latLng);
      const openId = popupOpenIdRef.current;
      if (openId != null && String(normalizeDeviceId(id)) === String(normalizeDeviceId(openId))) {
        const activeMarker = markersRef.current.get(id) || markersRef.current.get(String(id));
        activeMarker?._tl?.root?.parentElement?.__overlay?.draw?.();
      }
    },
    [follow, tails],
  );

  const animator = useMarkerAnimator(markersRef, handleFrame);

  const handleClosePopup = useCallback(() => {
    setPopupOpenId(null);
    onSelectRef.current?.(null);
  }, []);

  useEffect(() => {
    if (!map || !window.google?.maps?.event) return undefined;
    const clickListener = map.addListener('click', (event) => {
      const target = event?.domEvent?.target;
      if (
        target?.closest?.(
          '.tl-marker-interactive-container, .tl-map-popup-overlay, .tl-map-popup-anchor',
        )
      ) {
        return;
      }
      setPopupOpenId(null);
    });
    return () => {
      window.google?.maps?.event?.removeListener?.(clickListener);
    };
  }, [map]);

  useEffect(() => {
    markersRef.current.forEach((marker, id) => {
      setVehiclePopupOpen(
        marker,
        popupOpenId != null && String(normalizeDeviceId(id)) === String(normalizeDeviceId(popupOpenId)),
      );
    });
  }, [popupOpenId]);

  useEffect(() => {
    if (selectedMarkerRef.current) {
      setVehicleSelected(selectedMarkerRef.current, false);
    }
    if (selectedId == null) {
      selectedMarkerRef.current = null;
      return;
    }
    const normalizedId = normalizeDeviceId(selectedId);
    const marker =
      markersRef.current.get(normalizedId) || markersRef.current.get(String(normalizedId));
    if (!marker) {
      selectedMarkerRef.current = null;
      return;
    }
    setVehicleSelected(marker, true);
    selectedMarkerRef.current = marker;
  }, [selectedId]);

  useEffect(() => {
    if (selectedId == null) {
      if (popupOpenIdRef.current == null) {
        setPopupOpenId(null);
      }
      return;
    }
    if (!map) return;
    const id = normalizeDeviceId(selectedId);
    const marker = markersRef.current.get(id) || markersRef.current.get(String(id));
    const position = latestPositionsRef.current.find(
      (item) => String(normalizeDeviceId(item.deviceId)) === String(id),
    );
    const live = marker?.getLatLng?.();
    const lat = Number(live?.lat ?? position?.latitude);
    const lng = Number(live?.lng ?? position?.longitude);
    const ts = Number(position?.timestamp || 0);
    if (!isCleanVehicleCoordinate(lat, lng, ts)) return;
    focusOn([lat, lng]);
  }, [selectedId, map, focusOn, focusToken]);

  useEffect(() => {
    markersRef.current.forEach((marker) => {
      setVehicleLabelVisible(marker, showLabels && labelsZoomOkRef.current);
    });
  }, [showLabels, showMarkers]);

  useEffect(() => {
    if (!map || !window.google?.maps?.event) return undefined;
    const apply = () => {
      const zoom = map.getZoom?.();
      const visible = !Number.isFinite(zoom) || zoom >= LABEL_MIN_ZOOM;
      if (visible === labelsZoomOkRef.current) return;
      labelsZoomOkRef.current = visible;
      markersRef.current.forEach((marker) => {
        setVehicleLabelVisible(marker, showLabelsRef.current && visible);
      });
    };
    apply();
    const listener = map.addListener('zoom_changed', apply);
    return () => {
      window.google?.maps?.event?.removeListener?.(listener);
    };
  }, [map]);

  useEffect(() => {
    tails.setEnabled(showTails);
    if (showTails) {
      markersRef.current.forEach((marker, id) => {
        tails.setColor(id, marker._tl?.color || MARKER_STATUS_COLORS.moving);
        const current = marker.getLatLng?.();
        if (current && Number.isFinite(current.lat) && Number.isFinite(current.lng)) {
          tails.onMove(id, [current.lat, current.lng]);
        }
      });
    }
  }, [showTails, tails]);

  useEffect(() => {
    if (!map) return undefined;
    if (!showMarkers) {
      markersRef.current.forEach((marker) => {
        removeVehicleMarker(marker);
      });
      markersRef.current.clear();
      animator.clearAll?.();
      tails.clear();
      signaturesRef.current.clear();
      selectedMarkerRef.current = null;
      hasFitAllUnitsRef.current = false;
      setPopupOpenId(null);
      return undefined;
    }

    const activeIds = new Set();
    const now = performance.now();
    const wallClockNow = getNowMs();

    latestPositions.forEach((position) => {
      const deviceId = normalizeDeviceId(position.deviceId);
      const fullDevice = getMergedDevice(deviceId, position.rawDevice);
      const attrs = position.attributes || {};
      const telemetry = getTelemetryFromPosition(position, fullDevice, wallClockNow);

      if (
        !telemetry.visible ||
        !isCleanVehicleCoordinate(position.latitude, position.longitude, telemetry.gpsTimestamp)
      ) {
        return;
      }

      activeIds.add(deviceId);
      const existing = markersRef.current.get(deviceId);

      const signature = [
        position.timestamp,
        position.fixTime,
        position.deviceTime,
        position.latitude,
        position.longitude,
        position.speed,
        position.course,
        telemetry.address,
        attrs.totalDistance,
        attrs.ignition,
        attrs.motion,
        telemetry.name,
        telemetry.iconKey,
        fullDevice.status,
        fullDevice.expirationTime,
        telemetry.status,
        telemetry.color,
      ].join('|');

      if (existing && signaturesRef.current.get(deviceId) === signature) {
        return;
      }
      signaturesRef.current.set(deviceId, signature);

      const targetLat = Number(position.latitude);
      const targetLng = Number(position.longitude);
      const targetLatLng = [targetLat, targetLng];
      const { gpsTimestamp } = telemetry;

      if (existing) {
        updateVehicleContent(existing, telemetry);
        tails.setColor(deviceId, telemetry.color);

        const state = animator.getState?.(deviceId);
        if (gpsTimestamp && state?.lastGpsTimestamp && gpsTimestamp < state.lastGpsTimestamp) {
          return;
        }
        if (
          state &&
          Math.abs(state.targetLat - targetLat) < 1e-7 &&
          Math.abs(state.targetLng - targetLng) < 1e-7
        ) {
          return;
        }

        const from = existing.getLatLng?.() || { lat: targetLat, lng: targetLng };
        const { rawRotation } = telemetry;
        const currentCourse =
          state?.currentCourse ?? (Number.isFinite(rawRotation) ? rawRotation : 0);
        const targetCourse = telemetry.hasEffectiveCourse
          ? telemetry.effectiveCourse
          : Number.isFinite(rawRotation)
            ? rawRotation
            : currentCourse;
        const distance = calculateHaversineDistance(from.lat, from.lng, targetLat, targetLng);

        if (distance > TELEPORT_THRESHOLD_METERS) {
          animator.cancel?.(deviceId);
          existing._tl.lat = targetLat;
          existing._tl.lng = targetLng;
          existing._tl.pendingLat = targetLat;
          existing._tl.pendingLng = targetLng;
          existing._tl.overlay?.draw?.();
          setVehicleRotation(existing, targetCourse);
          animator.setState?.(deviceId, {
            startLat: targetLat,
            startLng: targetLng,
            targetLat,
            targetLng,
            startCourse: targetCourse,
            targetCourse,
            deltaCourse: 0,
            currentCourse: targetCourse,
            startTime: now,
            duration: 0,
            lastGpsTimestamp: gpsTimestamp,
          });
          follow(deviceId, targetLatLng);
          tails.onMove(deviceId, targetLatLng);
          tails.onFrame?.(deviceId, targetLatLng);
          return;
        }

        const gpsDelta =
          state?.lastGpsTimestamp && gpsTimestamp && gpsTimestamp > state.lastGpsTimestamp
            ? gpsTimestamp - state.lastGpsTimestamp
            : null;
        const baseDuration =
          gpsDelta !== null && gpsDelta > MIN_GLIDE_MS
            ? gpsDelta
            : Math.min(FALLBACK_GLIDE_MS, DEFAULT_PACKET_INTERVAL_MS);
        const duration = Math.min(Math.max(baseDuration, MIN_GLIDE_MS), MAX_GLIDE_MS);

        animator.setState?.(deviceId, {
          startLat: from.lat,
          startLng: from.lng,
          targetLat,
          targetLng,
          startCourse: currentCourse,
          targetCourse,
          deltaCourse: getShortestAngleDelta(currentCourse, targetCourse),
          currentCourse,
          startTime: now,
          duration,
          lastGpsTimestamp: gpsTimestamp,
          speedKph: telemetry.speedKph,
        });
        animator.start?.(deviceId);
        return;
      }

      const marker = createVehicleMarker(map, {
        latLng: targetLatLng,
        name: telemetry.name,
        iconKey: telemetry.iconKey,
        speedKph: telemetry.speedKph,
        color: telemetry.color,
        rotation: telemetry.initialRotation,
        address: telemetry.address,
        showLabel: showLabelsRef.current && labelsZoomOkRef.current,
        onClick: (coords) => {
          setPopupOpenId(deviceId);
          const latestPosition = latestPositionsRef.current.find(
            (item) => String(normalizeDeviceId(item.deviceId)) === String(deviceId),
          );
          if (typeof onSelectRef.current === 'function') {
            onSelectRef.current(deviceId, latestPosition?.id ?? position.id, coords);
          }
          try {
            dispatch(devicesActions.selectId(deviceId));
          } catch {}
        },
      });
      if (!marker) return;

      tails.setColor(deviceId, telemetry.color);
      markersRef.current.set(deviceId, marker);

      animator.setState?.(deviceId, {
        startLat: targetLat,
        startLng: targetLng,
        targetLat,
        targetLng,
        startCourse: telemetry.initialRotation,
        targetCourse: telemetry.initialRotation,
        deltaCourse: 0,
        currentCourse: telemetry.initialRotation,
        startTime: now,
        duration: 0,
        lastGpsTimestamp: gpsTimestamp,
      });

      tails.onMove(deviceId, targetLatLng);
      tails.onFrame?.(deviceId, targetLatLng);

      if (String(selectedIdRef.current) === String(deviceId)) {
        setVehicleSelected(marker, true);
        selectedMarkerRef.current = marker;
      }
      if (
        popupOpenIdRef.current != null &&
        String(normalizeDeviceId(popupOpenIdRef.current)) === String(deviceId)
      ) {
        setVehiclePopupOpen(marker, true);
      }
    });

    markersRef.current.forEach((marker, id) => {
      if (activeIds.has(id)) return;
      if (
        popupOpenIdRef.current != null &&
        String(normalizeDeviceId(id)) === String(normalizeDeviceId(popupOpenIdRef.current))
      ) {
        setPopupOpenId(null);
      }
      animator.remove?.(id);
      tails.remove(id);
      signaturesRef.current.delete(id);
      if (selectedMarkerRef.current === marker) {
        selectedMarkerRef.current = null;
      }
      removeVehicleMarker(marker);
      markersRef.current.delete(id);
    });

    if (
      !hasFitAllUnitsRef.current &&
      !userInteractedRef.current &&
      activeIds.size > 0 &&
      window.google?.maps?.LatLngBounds
    ) {
      const bounds = new window.google.maps.LatLngBounds();
      let count = 0;
      latestPositions.forEach((position) => {
        const id = normalizeDeviceId(position.deviceId);
        if (!activeIds.has(id)) return;
        const ts = Number(position.timestamp || 0);
        if (!isCleanVehicleCoordinate(position.latitude, position.longitude, ts)) return;
        bounds.extend({ lat: Number(position.latitude), lng: Number(position.longitude) });
        count += 1;
      });
      if (count > 0) {
        hasFitAllUnitsRef.current = true;
        map.fitBounds(bounds, 50);
        const listener = window.google?.maps?.event?.addListenerOnce?.(map, 'idle', () => {
          const z = map.getZoom?.();
          if (Number.isFinite(z) && z > INITIAL_FIT_MAX_ZOOM) {
            map.setZoom(INITIAL_FIT_MAX_ZOOM);
          }
        });
        return () => {
          window.google?.maps?.event?.removeListener?.(listener);
        };
      }
    }
    return undefined;
    // showLabels is handled by its own effect above, so toggling it does not rebuild markers.
  }, [
    map,
    latestPositions,
    showMarkers,
    dispatch,
    animator,
    follow,
    tails,
    userInteractedRef,
    statusTick,
    getMergedDevice,
  ]);

  useEffect(() => {
    return () => {
      markersRef.current.forEach((marker) => {
        removeVehicleMarker(marker);
      });
      markersRef.current.clear();
      selectedMarkerRef.current = null;
      hasFitAllUnitsRef.current = false;
      tails.clear();
    };
  }, [animator, tails]);

  // Keep this below the marker effect so it sees the latest markers.
  useVehicleCluster({
    map,
    markersRef,
    tails,
    enabled: showCluster,
    // The selected unit and the open popup are never swallowed by a cluster.
    keepIds: [selectedId, popupOpenId],
    version: `${showMarkers}|${latestPositions.length}|${statusTick}`,
    onClusterClick: handleClosePopup,
  });

  const popupData = useMemo(() => {
    if (!map || popupOpenId == null) return null;
    const normalizedOpenId = String(normalizeDeviceId(popupOpenId));
    const position =
      latestPositions.find(
        (item) => String(normalizeDeviceId(item.deviceId)) === normalizedOpenId,
      ) || null;
    if (!position) return null;

    const device = getMergedDevice(popupOpenId, position.rawDevice);
    const marker =
      markersRef.current.get(popupOpenId) ||
      markersRef.current.get(String(popupOpenId)) ||
      markersRef.current.get(normalizedOpenId) ||
      null;
    const livePosition = marker?.getLatLng?.();
    const ts = Number(position.timestamp || 0);
    const hasLivePosition =
      livePosition && isCleanVehicleCoordinate(livePosition.lat, livePosition.lng, ts);
    const lat = hasLivePosition ? livePosition.lat : position.latitude;
    const lng = hasLivePosition ? livePosition.lng : position.longitude;
    const effectivePosition = {
      ...position,
      latitude: lat,
      longitude: lng,
      address: cleanAddressText(position.address),
    };
    return {
      pos: effectivePosition,
      dev: device,
      marker,
    };
  }, [map, popupOpenId, latestPositions, getMergedDevice]);

  if (!popupData) return null;

  // The popup card looks up the address itself, so it is not geocoded a second time here.
  return (
    <VehiclePopupCard
      map={map}
      position={popupData.pos}
      device={popupData.dev}
      marker={popupData.marker}
      address={popupData.pos.address}
      onClose={handleClosePopup}
    />
  );
};

export default memo(ObjectMarkers);
export { ObjectMarkers, ObjectMarkers as MapPositions };