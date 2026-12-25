import { useCallback, useEffect, useMemo, useRef } from 'react';

import {
  TELEPORT_THRESHOLD_METERS,
  getShortestAngleDelta,
} from './mapPositionUtils';
import {
  setVehicleLatLng,
  setVehicleRotation,
} from './VehicleMarker';

const METERS_PER_DEGREE = 111320;
const MAX_FRAME_DELTA = 0.1;
const MIN_GLIDE_SECONDS = 0.8;
const MAX_GLIDE_SECONDS = 30;
const LATE_AFTER_SECONDS = 20;
const CATCH_UP_SECONDS = 3; // how fast a late unit drives to where it really is
const BACKLOG_SECONDS = 2; // old movement left over when a new fix arrives
const DEFAULT_GAP_SECONDS = 10;
const MAX_WAYPOINTS = 60;
const TURN_RATE = 240;

const rad = (degrees) => (degrees * Math.PI) / 180;

const normalizeAngle = (degrees) => ((degrees % 360) + 360) % 360;

const distanceBetween = (a, b) => {
  const latitudeFactor = Math.cos(rad((a.lat + b.lat) / 2));

  return Math.hypot(
    (b.lat - a.lat) * METERS_PER_DEGREE,
    (b.lng - a.lng) * METERS_PER_DEGREE * latitudeFactor,
  );
};

const bearingBetween = (a, b) => {
  const latitude = rad(a.lat);

  return normalizeAngle(
    (Math.atan2(
      (b.lng - a.lng) * Math.cos(latitude),
      b.lat - a.lat,
    ) * 180) / Math.PI,
  );
};

const validCoordinate = (lat, lng) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  Math.abs(lat) <= 90 &&
  Math.abs(lng) <= 180;

const createSegment = (from, to, duration) => ({
  from: { lat: from.lat, lng: from.lng },
  to: { lat: to.lat, lng: to.lng },
  length: distanceBetween(from, to),
  elapsed: 0,
  duration,
});

export default function useMarkerAnimator(markersRef, onFrame) {
  const states = useRef(new Map());
  const models = useRef(new Map());

  const raf = useRef(null);
  const lastFrame = useRef(0);
  const callbackRef = useRef(onFrame);

  callbackRef.current = onFrame;

  const emit = useCallback(
    (id, model) => {
      const marker = markersRef.current.get(id);
      if (!marker) return;

      const state = states.current.get(id);

      if (state) {
        state.currentCourse = model.course;
      }

      setVehicleLatLng(marker, [model.lat, model.lng]);
      setVehicleRotation(marker, model.course);

      callbackRef.current?.(
        id,
        [model.lat, model.lng],
        model.course,
      );
    },
    [markersRef],
  );

  const tick = useCallback(
    (now) => {
      raf.current = null;

      const elapsed = lastFrame.current
        ? (now - lastFrame.current) / 1000
        : 0;

      const dt = Math.min(
        MAX_FRAME_DELTA,
        Math.max(0, elapsed),
      );

      lastFrame.current = now;

      let hasActiveAnimations = false;

      models.current.forEach((model, id) => {
        if (!model.queue.length) return;

        let remainingTime = dt;
        let changed = false;

        while (remainingTime > 0 && model.queue.length) {
          const segment = model.queue[0];

          const segmentRemaining = Math.max(
            0,
            segment.duration - segment.elapsed,
          );

          const step = Math.min(
            remainingTime,
            segmentRemaining,
          );

          segment.elapsed += step;
          remainingTime -= step;

          const progress = segment.duration > 0
            ? Math.min(1, segment.elapsed / segment.duration)
            : 1;

          model.lat =
            segment.from.lat +
            (segment.to.lat - segment.from.lat) * progress;

          model.lng =
            segment.from.lng +
            (segment.to.lng - segment.from.lng) * progress;

          if (segment.length > 3) {
            const targetCourse = bearingBetween(
              segment.from,
              segment.to,
            );

            const delta = getShortestAngleDelta(
              model.course,
              targetCourse,
            );

            const maxTurn = TURN_RATE * step;

            model.course = normalizeAngle(
              model.course +
              Math.max(-maxTurn, Math.min(maxTurn, delta)),
            );
          }

          changed = true;

          if (progress >= 1) {
            model.lat = segment.to.lat;
            model.lng = segment.to.lng;
            model.queue.shift();
            // Corners are passed through, never cut, even when moving fast.
            if (model.queue.length) emit(id, model);
          }
        }

        if (changed) {
          emit(id, model);
        }

        if (model.queue.length) {
          hasActiveAnimations = true;
        }
      });

      if (hasActiveAnimations) {
        raf.current = requestAnimationFrame(tick);
      } else {
        lastFrame.current = 0;
      }
    },
    [emit],
  );

  const kick = useCallback(() => {
    if (raf.current !== null) return;

    lastFrame.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  }, [tick]);

  const setState = useCallback(
    (id, nextState) => {
      if (id == null || !nextState) return;

      const target = {
        lat: Number(nextState.targetLat),
        lng: Number(nextState.targetLng),
      };

      if (!validCoordinate(target.lat, target.lng)) return;

      const previousState = states.current.get(id);

      states.current.set(id, {
        ...previousState,
        ...nextState,
      });

      let model = models.current.get(id);

      const targetCourse = normalizeAngle(
        Number(
          nextState.targetCourse ??
          nextState.currentCourse ??
          model?.course ??
          0,
        ) || 0,
      );

      /*
       * First marker update:
       * Create the animation model directly at the GPS position.
       */
      if (!model) {
        model = {
          lat: target.lat,
          lng: target.lng,
          course: targetCourse,
          queue: [],
          gap: DEFAULT_GAP_SECONDS,
          lastFix: { ...target },
        };

        models.current.set(id, model);
        emit(id, model);
        return;
      }

      /*
       * duration: 0 means an immediate position update.
       * Never animate a teleport or initial snap.
       */
      if (nextState.duration === 0) {
        model.queue.length = 0;

        model.lat = target.lat;
        model.lng = target.lng;
        model.course = targetCourse;
        model.lastFix = { ...target };

        emit(id, model);
        return;
      }

      /*
       * Ignore duplicate GPS coordinates.
       */
      if (
        model.lastFix &&
        distanceBetween(model.lastFix, target) < 1
      ) {
        return;
      }

      const from = model.queue.length
        ? model.queue[model.queue.length - 1].to
        : { lat: model.lat, lng: model.lng };

      const distance = distanceBetween(from, target);

      /*
       * Large jumps should snap rather than animate across the map.
       */
      if (distance > TELEPORT_THRESHOLD_METERS) {
        model.queue.length = 0;

        model.lat = target.lat;
        model.lng = target.lng;
        model.course = targetCourse;
        model.lastFix = { ...target };

        emit(id, model);
        return;
      }

      const gap = (Number(nextState.duration) || 10000) / 1000;
      const late = gap > Math.max(LATE_AFTER_SECONDS, model.gap * 2);
      const duration = late
        ? CATCH_UP_SECONDS
        : Math.min(MAX_GLIDE_SECONDS, Math.max(MIN_GLIDE_SECONDS, gap));

      // Learn how often this unit reports, so slow reporters are not "late".
      model.gap = model.gap * 0.6 + Math.min(gap, 60) * 0.4;

      // Still driving older fixes: finish them quickly, without skipping any.
      const left = model.queue.reduce(
        (sum, segment) => sum + segment.duration - segment.elapsed,
        0,
      );

      if (left > BACKLOG_SECONDS) {
        const scale = BACKLOG_SECONDS / left;
        model.queue = model.queue.map((segment) =>
          createSegment(
            segment.elapsed ? model : segment.from,
            segment.to,
            (segment.duration - segment.elapsed) * scale,
          ),
        );
      }

      if (model.queue.length >= MAX_WAYPOINTS) model.queue.shift();

      model.queue.push(createSegment(from, target, duration));

      model.lastFix = { ...target };

      kick();
    },
    [emit, kick],
  );

  const getState = useCallback(
    (id) => states.current.get(id),
    [],
  );

  const start = useCallback(() => {
    kick();
  }, [kick]);

  const cancel = useCallback((id) => {
    const model = models.current.get(id);

    if (!model) return;

    model.queue.length = 0;
  }, []);

  const remove = useCallback((id) => {
    states.current.delete(id);
    models.current.delete(id);
  }, []);

  const clearAll = useCallback(() => {
    states.current.clear();
    models.current.clear();

    if (raf.current !== null) {
      cancelAnimationFrame(raf.current);
      raf.current = null;
    }

    lastFrame.current = 0;
  }, []);

  const snapAll = useCallback(() => {
    models.current.forEach((model, id) => {
      if (!model.lastFix) return;

      model.lat = model.lastFix.lat;
      model.lng = model.lastFix.lng;
      model.queue.length = 0;

      emit(id, model);
    });

    if (raf.current !== null) {
      cancelAnimationFrame(raf.current);
      raf.current = null;
    }

    lastFrame.current = 0;
  }, [emit]);

  useEffect(() => clearAll, [clearAll]);

  return useMemo(
    () => ({
      getState,
      setState,
      start,
      cancel,
      remove,
      clearAll,
      snapAll,
    }),
    [
      getState,
      setState,
      start,
      cancel,
      remove,
      clearAll,
      snapAll,
    ],
  );
}