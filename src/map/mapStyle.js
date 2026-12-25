export const DEFAULT_CENTER = {
  lat: -15.3875,
  lng: 28.3228,
};

export const DEFAULT_ZOOM = 7;
export const MIN_ZOOM = 3;
export const MAX_ZOOM = 21;
export const SELECT_ZOOM = 17;

export const DEFAULT_MAP_TYPE = 'hybrid';

export const MAP_TYPES = [
  { id: 'hybrid', title: 'Google Hybrid' },
  { id: 'roadmap', title: 'Google Normal' },
  { id: 'satellite', title: 'Google Satellite' },
  { id: 'terrain', title: 'Google Terrain' },
  { id: 'osm', title: 'OpenStreetMaps' },
];

export const CLEAN_STYLE = [
  {
    featureType: 'poi',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'transit',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'road',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'administrative.land_parcel',
    stylers: [{ visibility: 'off' }],
  },
];

export const styleFor = (mapTypeId) =>
  mapTypeId === 'roadmap' ? CLEAN_STYLE : [];

export const buildMapOptions = (camera) => ({
  center: camera?.center || DEFAULT_CENTER,
  zoom: camera?.zoom ?? DEFAULT_ZOOM,

  minZoom: MIN_ZOOM,
  maxZoom: MAX_ZOOM,

  disableDefaultUI: true,

  zoomControl: false,
  rotateControl: false,
  streetViewControl: false,
  fullscreenControl: false,
  mapTypeControl: false,
  scaleControl: false,
  cameraControl: false,

  clickableIcons: false,
  gestureHandling: 'greedy',

  tilt: 0,
  headingInteractive: false,
  tiltInteractive: false,
  isFractionalZoomEnabled: false,
  backgroundColor: '#e9eef2',
  keyboardShortcuts: false,
});
