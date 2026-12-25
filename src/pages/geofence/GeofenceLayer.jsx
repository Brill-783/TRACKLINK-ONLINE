import { useEffect, useRef } from 'react';
import { useMap } from '../../map/MapView';
import { BRAND } from '../../brand/brand';
import { areaKm2, parseArea } from './geo';

export const createLabel = (map, position, text, color) => {
  const overlay = new window.google.maps.OverlayView();
  const node = document.createElement('div');
  node.textContent = text;
  node.style.cssText = `position:absolute;transform:translate(-50%,-50%);white-space:nowrap;pointer-events:none;padding:3px 8px;border-radius:4px;color:#fff;font:600 12px var(--tl-font-sans);background:${color}`;
  overlay.onAdd = () => overlay.getPanes().floatPane.appendChild(node);
  overlay.draw = () => {
    const point = overlay.getProjection().fromLatLngToDivPixel(new window.google.maps.LatLng(position));
    node.style.left = `${point.x}px`;
    node.style.top = `${point.y}px`;
  };
  overlay.onRemove = () => node.remove();
  overlay.setMap(map);
  return overlay;
};

export const centerOf = (shape, bounds) => (shape.type === 'circle' ? shape.center : bounds.getCenter().toJSON());

export const boundsOf = (shape) => {
  const bounds = new window.google.maps.LatLngBounds();
  if (shape.type === 'circle') {
    const dLat = shape.radius / 111320;
    const dLng = dLat / Math.cos((shape.center.lat * Math.PI) / 180);
    bounds.extend({ lat: shape.center.lat + dLat, lng: shape.center.lng + dLng });
    bounds.extend({ lat: shape.center.lat - dLat, lng: shape.center.lng - dLng });
  } else {
    shape.path.forEach((point) => bounds.extend(point));
  }
  return bounds;
};

const GeofenceLayer = ({ geofences, focus }) => {
  const { map } = useMap();
  const focused = useRef(null);

  useEffect(() => {
    const maps = window.google.maps;
    const drawn = [];
    geofences.forEach((geofence) => {
      const shape = parseArea(geofence.area);
      if (!shape) return;
      const color = geofence.attributes?.color || BRAND.primary;
      const style = { map, clickable: false, strokeColor: color, strokeWeight: 3, fillColor: color, fillOpacity: 0.2 };
      if (shape.type === 'circle') drawn.push(new maps.Circle({ ...style, center: shape.center, radius: shape.radius }));
      else if (shape.type === 'polygon') drawn.push(new maps.Polygon({ ...style, paths: shape.path }));
      else drawn.push(new maps.Polyline({ ...style, path: shape.path }));
      const km2 = areaKm2(shape);
      const text = `${geofence.name || ''}${km2 === null ? '' : ` ${km2.toFixed(4)} km²`}`;
      drawn.push(createLabel(map, centerOf(shape, boundsOf(shape)), text, color));
    });
    return () => drawn.forEach((item) => item.setMap(null));
  }, [map, geofences]);

  useEffect(() => {
    if (focused.current === focus.key) return;
    const target = geofences.find((g) => String(g.id) === String(focus.id));
    const shape = target && parseArea(target.area);
    if (!shape) return;
    focused.current = focus.key;
    map.fitBounds(boundsOf(shape), 60);
    window.google.maps.event.addListenerOnce(map, 'idle', () => {
      if (map.getZoom() > 17) map.setZoom(17);
    });
  }, [map, geofences, focus]);

  return null;
};

export default GeofenceLayer;
