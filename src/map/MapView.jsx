import React, {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { loadGoogleMaps } from './googleMaps';
import {
  DEFAULT_MAP_TYPE,
  MAP_TYPES,
  buildMapOptions,
  styleFor,
} from './mapStyle';

const MapContext = createContext(null);

export const useMap = () => useContext(MapContext);

const CAMERA_STORAGE_KEY = 'tracklinkMapCamera';
const MAP_TYPE_STORAGE_KEY = 'tracklinkMapType';
const FONT_FAMILY = "'Inter', 'Google Sans Text', 'Roboto', Arial, sans-serif";

const EMPTY_STYLE = {};

const createOsmMapType = () => {
  const gMaps = window.google?.maps;

  if (!gMaps?.ImageMapType || !gMaps?.Size) return null;

  return new gMaps.ImageMapType({
    name: 'OpenStreetMaps',
    alt: 'OpenStreetMap tiles',
    tileSize: new gMaps.Size(256, 256),
    minZoom: 0,
    maxZoom: 19,
    getTileUrl: (coord, zoom) => {
      if (!coord || zoom < 0) return null;

      const maxTiles = 2 ** zoom;
      const wrappedX = ((coord.x % maxTiles) + maxTiles) % maxTiles;

      if (coord.y < 0 || coord.y >= maxTiles) return null;

      const sub = ['a', 'b', 'c'][
        Math.abs(wrappedX + coord.y) % 3
      ];

      return `https://${sub}.tile.openstreetmap.org/${zoom}/${wrappedX}/${coord.y}.png`;
    },
  });
};

const applyMapTypeToInstance = (currentMap, nextType) => {
  if (
    !currentMap ||
    !MAP_TYPES.some((type) => type.id === nextType)
  ) {
    return;
  }

  if (nextType === 'osm') {
    if (!currentMap.mapTypes?.get?.('osm')) {
      const osmType = createOsmMapType();

      if (osmType) {
        currentMap.mapTypes.set('osm', osmType);
      }
    }

    if (currentMap.getMapTypeId?.() !== 'osm') {
      currentMap.setMapTypeId('osm');
    }

    currentMap.setOptions({ styles: [] });
    return;
  }

  if (currentMap.getMapTypeId?.() !== nextType) {
    currentMap.setMapTypeId(nextType);
  }

  currentMap.setOptions({
    styles: styleFor(nextType),
  });
};

const getSavedCamera = () => {
  try {
    const saved = localStorage.getItem(CAMERA_STORAGE_KEY);

    if (!saved) return null;

    const camera = JSON.parse(saved);

    if (
      Number.isFinite(camera?.lat) &&
      Number.isFinite(camera?.lng) &&
      Number.isFinite(camera?.zoom)
    ) {
      return {
        center: {
          lat: camera.lat,
          lng: camera.lng,
        },
        zoom: camera.zoom,
      };
    }
  } catch {
    // Ignore invalid saved camera data.
  }

  return null;
};

const getSavedMapType = () => {
  try {
    const saved = localStorage.getItem(MAP_TYPE_STORAGE_KEY);

    return MAP_TYPES.some((type) => type.id === saved)
      ? saved
      : DEFAULT_MAP_TYPE;
  } catch {
    return DEFAULT_MAP_TYPE;
  }
};

/* Avoid writing unchanged camera values repeatedly. */
let lastSavedCamera = '';

const saveCamera = (map) => {
  try {
    const center = map.getCenter?.();
    const zoom = map.getZoom?.();

    const lat =
      typeof center?.lat === 'function'
        ? center.lat()
        : center?.lat;

    const lng =
      typeof center?.lng === 'function'
        ? center.lng()
        : center?.lng;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      !Number.isFinite(zoom)
    ) {
      return;
    }

    const serialized = JSON.stringify({
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      zoom,
    });

    if (serialized === lastSavedCamera) return;

    localStorage.setItem(CAMERA_STORAGE_KEY, serialized);
    lastSavedCamera = serialized;
  } catch {
    // Storage is optional.
  }
};

/* One shared map instance across route changes. */
let sharedMap = null;
let sharedNode = null;
let googleMapsPromise = null;

const getGoogleMaps = () => {
  if (!googleMapsPromise) {
    googleMapsPromise = loadGoogleMaps().catch((error) => {
      googleMapsPromise = null;
      throw error;
    });
  }

  return googleMapsPromise;
};

/* Lets the app fetch the Google Maps script before the map is on screen. */
export const preloadGoogleMaps = () => {
  getGoogleMaps().catch(() => {});
};

const MapView = ({
  children,
  className = '',
  style,
  onMapReady,
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(sharedMap);
  const onMapReadyRef = useRef(onMapReady);
  const initializedRef = useRef(false);

  const [map, setMap] = useState(() => sharedMap);
  const [error, setError] = useState('');
  const [mapTypeId, setMapTypeId] = useState(getSavedMapType);

  useEffect(() => {
    onMapReadyRef.current = onMapReady;
  }, [onMapReady]);

  const changeMapType = useCallback((nextType) => {
    if (!MAP_TYPES.some((type) => type.id === nextType)) {
      return;
    }

    setMapTypeId((previous) =>
      previous === nextType ? previous : nextType
    );

    try {
      localStorage.setItem(MAP_TYPE_STORAGE_KEY, nextType);
    } catch {
      // Storage is optional.
    }

    applyMapTypeToInstance(mapRef.current, nextType);
  }, []);

  /* Layout effect: a cached map is re-attached before paint, with no blank flash. */
  useLayoutEffect(() => {
    let active = true;

    const initializeMap = async () => {
      if (initializedRef.current && mapRef.current) return;

      initializedRef.current = true;

      try {
        setError('');

        const initialMapType = getSavedMapType();

        /* Reuse the existing Google Maps instance. */
        if (sharedMap && sharedNode && containerRef.current) {
          if (sharedNode.parentNode !== containerRef.current) {
            containerRef.current.appendChild(sharedNode);
          }

          mapRef.current = sharedMap;

          applyMapTypeToInstance(sharedMap, initialMapType);

          setMap(sharedMap);
          setMapTypeId(initialMapType);

          requestAnimationFrame(() => {
            if (!active) return;

            // Only resize if the container size really changed. Firing
            // 'resize' on every route change makes Google drop tiles
            // (grey map) and can reset zoom, like Quadratex never does.
            const rect = containerRef.current?.getBoundingClientRect();
            const sizeKey = rect
              ? `${Math.round(rect.width)}x${Math.round(rect.height)}`
              : '';

            if (sizeKey && sizeKey !== sharedMap.__tlSizeKey) {
              const center = sharedMap.getCenter?.();
              const zoom = sharedMap.getZoom?.();

              window.google?.maps?.event?.trigger(
                sharedMap,
                'resize'
              );

              if (center) sharedMap.setCenter(center);
              if (Number.isFinite(zoom)) sharedMap.setZoom(zoom);

              sharedMap.__tlSizeKey = sizeKey;
            }

            if (typeof onMapReadyRef.current === 'function') {
              onMapReadyRef.current(sharedMap);
            }
          });

          return;
        }

        const mapsLibrary = await getGoogleMaps();

        if (!active || !containerRef.current) {
          initializedRef.current = false;
          return;
        }

        const MapConstructor = mapsLibrary?.Map;

        if (typeof MapConstructor !== 'function') {
          throw new Error(
            'Google Maps did not provide the Map constructor.'
          );
        }

        const camera = getSavedCamera();
        const options = buildMapOptions(camera);

        options.mapTypeId =
          initialMapType === 'osm'
            ? 'roadmap'
            : initialMapType;

        options.styles = styleFor(options.mapTypeId);

        const node = document.createElement('div');

        node.style.cssText =
          'position:absolute;inset:0;width:100%;height:100%;';

        containerRef.current.appendChild(node);

        const instance = new MapConstructor(node, options);

        applyMapTypeToInstance(instance, initialMapType);

        sharedMap = instance;
        sharedNode = node;
        mapRef.current = instance;

        const rect = containerRef.current.getBoundingClientRect();
        instance.__tlSizeKey = `${Math.round(rect.width)}x${Math.round(rect.height)}`;

        if (!active) return;

        setMap(instance);
        setMapTypeId(initialMapType);

        if (typeof onMapReadyRef.current === 'function') {
          onMapReadyRef.current(instance);
        }
      } catch (err) {
        initializedRef.current = false;

        if (!active) return;

        setError(
          err?.message || 'Unable to load Google Maps.'
        );
      }
    };

    const handleAuthFailure = () => {
      if (!active) return;

      setError(
        'Google Maps rejected the API key. Check its permissions and billing.'
      );
    };

    window.addEventListener(
      'tracklink:gmaps-auth-failure',
      handleAuthFailure
    );

    initializeMap();

    return () => {
      active = false;

      window.removeEventListener(
        'tracklink:gmaps-auth-failure',
        handleAuthFailure
      );

      /* Keep the map node attached. Detaching it makes Google redraw
         all tiles from grey on the next page. MainPage keeps the map
         mounted and covers it on non-map pages. */

      mapRef.current = null;
    };
  }, []);

  /* Persist camera position only when it changes. */
  useEffect(() => {
    if (!map) return undefined;

    const listener = map.addListener('idle', () => {
      saveCamera(map);
    });

    return () => listener?.remove?.();
  }, [map]);

  const contextValue = useMemo(
    () => ({
      map,
      mapTypeId,
      mapTypes: MAP_TYPES,
      changeMapType,
    }),
    [map, mapTypeId, changeMapType]
  );

  const containerStyle = useMemo(
    () => ({
      position: 'absolute',
      inset: 0,
      width: '100%',
      height: '100%',
      background: '#e9eef2',
    }),
    []
  );

  const rootStyle = useMemo(
    () => ({
      position: 'relative',
      width: '100%',
      height: '100%',
      minWidth: 0,
      minHeight: 0,
      overflow: 'hidden',
      background: '#f8fafc',
      fontFamily: FONT_FAMILY,
      ...style,
    }),
    [style]
  );

  return (
    <div className={className} style={rootStyle}>
      <div
        ref={containerRef}
        aria-label="TrackLink live vehicle map"
        style={containerStyle}
      />

      {error && (
        <div
          role="alert"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#f8fafc',
            color: '#334155',
            fontFamily: FONT_FAMILY,
            fontSize: 13.5,
            fontWeight: 500,
            textAlign: 'center',
          }}
        >
          {error}
        </div>
      )}

      {map && !error && (
        <MapContext.Provider value={contextValue}>
          {children}
        </MapContext.Provider>
      )}
    </div>
  );
};

export default memo(MapView);
