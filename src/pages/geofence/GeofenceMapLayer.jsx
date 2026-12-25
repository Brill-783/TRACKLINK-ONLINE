import GeofenceDraw from './GeofenceDraw';
import GeofenceLayer from './GeofenceLayer';
import { useGeofenceMap } from './geofenceStore';

const GeofenceMapLayer = () => {
  const { geofences, focus, draw } = useGeofenceMap();
  return (
    <>
      <GeofenceLayer geofences={geofences} focus={focus} />
      {draw && <GeofenceDraw {...draw} key={draw.id} />}
    </>
  );
};

export default GeofenceMapLayer;
