
import React, { memo, useMemo, useRef, useState } from 'react';

import ObjectMarkers from './Objectsmaker/ObjectMarkers';
import useLatestPositions from './Objectsmaker/useLatestPositions';
import MapToolbars from './maptoolbars';
import EventMapPopup from './EventMapPopup';
import { evaluateLiveStatus } from '../pages/objects/deviceStatus';
import { useNow } from '../pages/objects/LiveUnits';

const EMPTY_POSITIONS = [];

const shallowSame = (a, b) => {
  if (a === b) return true;
  if (!a || !b) return false;

  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;

  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    if (a[key] !== b[key]) return false;
  }

  return true;
};

/*
 * Retain the same object reference for unchanged vehicles.
 * Retain the same array when no vehicle values have changed.
 */
const useStablePositions = (latest, now) => {
  const cache = useRef({
    list: EMPTY_POSITIONS,
    byId: new Map(),
  });

  return useMemo(() => {
    const previous = cache.current;
    const source = Array.isArray(latest) ? latest : EMPTY_POSITIONS;

    const nextById = new Map();
    const nextList = [];
    let changed = source.length !== previous.list.length;

    for (let i = 0; i < source.length; i += 1) {
      const position = source[i];

      if (!position) continue;

      const live = evaluateLiveStatus(
        position.rawDevice,
        position,
        now,
      );

      const next = {
        ...position,
        status: live.status,
        statusColor: live.color,
        speedKph: live.speedKph,
        showMarker: live.showMarker,
      };

      const key = String(position.deviceId);
      const old = previous.byId.get(key);

      const stable = old && shallowSame(old, next)
        ? old
        : next;

      nextById.set(key, stable);
      nextList.push(stable);

      if (!changed && previous.list[i] !== stable) {
        changed = true;
      }
    }

    if (!changed && nextList.length === previous.list.length) {
      // Keep the stable list but refresh the lookup cache.
      cache.current = {
        list: previous.list,
        byId: nextById,
      };

      return previous.list;
    }

    cache.current = {
      list: nextList,
      byId: nextById,
    };

    return nextList;
  }, [latest, now]);
};

const ObjectsMapLayer = ({
  selectedId = null,
  onSelect,
  onOpenNotifications,
  unreadAlertCount = 0,
  showToolbar = true,
  focusToken = 0,
}) => {
  const [showMarkers, setShowMarkers] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showTails, setShowTails] = useState(true);
  const [showCluster, setShowCluster] = useState(true);

  const now = useNow(5000);
  const latest = useLatestPositions();

  const positionList = useStablePositions(latest, now);

  const deviceList = useMemo(
    () => positionList.map((position) => position.rawDevice),
    [positionList],
  );

  const selectedPosition = useMemo(() => {
    if (selectedId == null) return null;

    const selectedKey = String(selectedId);

    return (
      positionList.find(
        (position) => String(position.deviceId) === selectedKey,
      ) || null
    );
  }, [positionList, selectedId]);

  return (
    <>
      <EventMapPopup />

      <ObjectMarkers
        devices={deviceList}
        positions={positionList}
        selectedId={selectedId}
        onSelect={onSelect}
        showMarkers={showMarkers}
        showLabels={showLabels}
        showTails={showTails}
        showCluster={showCluster}
        focusToken={focusToken}
      />

      {showToolbar && (
        <MapToolbars
          filteredPositions={positionList}
          selectedPosition={selectedPosition}
          showMarkers={showMarkers}
          onToggleMarkers={setShowMarkers}
          showLabels={showLabels}
          onToggleLabels={setShowLabels}
          showTails={showTails}
          onToggleTails={setShowTails}
          isClusterActive={showCluster}
          onToggleCluster={setShowCluster}
          onOpenNotifications={onOpenNotifications}
          unreadAlertCount={unreadAlertCount}
        />
      )}
    </>
  );
};

export default memo(ObjectsMapLayer);
