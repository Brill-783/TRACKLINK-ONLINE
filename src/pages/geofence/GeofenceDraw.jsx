import { useEffect, useRef } from 'react';
import { useMap } from '../../map/MapView';
import { areaKm2, distance, parseArea } from './geo';
import { boundsOf, centerOf, createLabel } from './GeofenceLayer';

const GeofenceDraw = ({ mode, name, color, area, onChange }) => {
  const { map } = useMap();
  const live = useRef({});
  live.current = { ...live.current, name, color, onChange };
  const initial = useRef(area);

  useEffect(() => {
    const maps = window.google.maps;
    const saved = parseArea(initial.current);
    const style = () => ({ strokeColor: live.current.color, strokeWeight: 2, fillColor: live.current.color, fillOpacity: 0.3 });
    const listeners = [];
    let shape = null;
    let label = null;
    let start = null;
    let guide = null;

    const read = () => {
      if (!shape) return null;
      if (mode === 'circle') return { type: 'circle', center: shape.getCenter().toJSON(), radius: Math.round(shape.getRadius()) };
      const path = shape.getPath().getArray().map((p) => p.toJSON());
      return path.length >= 3 ? { type: 'polygon', path } : null;
    };
    const showLabel = () => {
      label?.setMap(null);
      const zone = read();
      label = zone && createLabel(map, centerOf(zone, boundsOf(zone)), `${live.current.name || ''} ${areaKm2(zone).toFixed(4)} km²`, live.current.color);
    };
    const emit = () => {
      const zone = read();
      let text = null;
      if (zone?.type === 'circle') text = `CIRCLE (${zone.center.lat} ${zone.center.lng}, ${zone.radius})`;
      if (zone?.type === 'polygon') text = `POLYGON((${[...zone.path, zone.path[0]].map((p) => `${p.lat} ${p.lng}`).join(', ')}))`;
      live.current.onChange(text);
      showLabel();
    };
    live.current.restyle = () => {
      shape?.setOptions(style());
      showLabel();
    };

    map.setOptions({ draggableCursor: 'crosshair', disableDoubleClickZoom: true });

    if (mode === 'circle') {
      const makeCircle = (center, radius) => {
        shape = new maps.Circle({ ...style(), map, center, radius, clickable: false });
      };
      const finish = () => {
        if (!shape || !start) return;
        start = null;
        if (shape.getRadius() < 5) shape.setRadius(100);
        shape.setOptions({ editable: true, clickable: true });
        map.setOptions({ draggable: true, draggableCursor: null });
        listeners.push(shape.addListener('radius_changed', emit), shape.addListener('center_changed', emit));
        emit();
      };
      if (saved?.type === 'circle') {
        start = saved.center;
        makeCircle(saved.center, saved.radius);
        finish();
      } else {
        map.setOptions({ draggable: false });
        listeners.push(
          map.addListener('mousedown', (e) => {
            if (shape) return;
            start = e.latLng.toJSON();
            makeCircle(start, 1);
          }),
          map.addListener('mousemove', (e) => {
            if (start) shape.setRadius(Math.max(distance(start, e.latLng.toJSON()), 1));
          })
        );
        window.addEventListener('pointerup', finish);
        live.current.stop = () => window.removeEventListener('pointerup', finish);
      }
    } else {
      const path = new maps.MVCArray((saved?.path || []).map((p) => new maps.LatLng(p)));
      shape = new maps.Polygon({ ...style(), map, editable: true });
      shape.setPath(path);
      ['set_at', 'insert_at', 'remove_at'].forEach((type) => listeners.push(path.addListener(type, emit)));
      listeners.push(shape.addListener('rightclick', (e) => {
        if (e.vertex != null) path.removeAt(e.vertex);
      }));
      if (!saved) {
        const add = (e) => {
          if (e.vertex == null && e.edge == null) path.push(e.latLng);
        };
        listeners.push(map.addListener('click', add), shape.addListener('click', add));
        guide = new maps.Polyline({ map, clickable: false, strokeColor: live.current.color, strokeWeight: 2 });
        const follow = (e) => {
          const points = path.getArray();
          if (!points.length || !e.latLng) return;
          guide.setOptions({ strokeColor: live.current.color });
          guide.setPath(points.length > 1 ? [points[points.length - 1], e.latLng, points[0]] : [points[0], e.latLng]);
        };
        listeners.push(
          map.addListener('mousemove', follow),
          shape.addListener('mousemove', follow),
          map.addListener('mouseout', () => guide.setPath([]))
        );
      }
      showLabel();
    }

    if (saved) map.fitBounds(boundsOf(saved), 60);

    return () => {
      listeners.forEach((listener) => listener.remove());
      live.current.stop?.();
      live.current.restyle = null;
      shape?.setMap(null);
      guide?.setMap(null);
      label?.setMap(null);
      map.setOptions({ draggable: true, draggableCursor: null, disableDoubleClickZoom: false });
    };
  }, [map, mode]);

  useEffect(() => { live.current.restyle?.(); }, [color, name]);

  return null;
};

export default GeofenceDraw;
