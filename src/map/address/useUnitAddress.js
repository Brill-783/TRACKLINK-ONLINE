import { shallowEqual, useSelector } from 'react-redux';
import { useGoogleAddressStatus } from './googleAddress';

const EMPTY_OBJ = Object.freeze({});

// The one place that decides which address a unit shows.
// Used by the map popup, the status card and the home page.
export const useUnitAddress = (position) => {
  const server = useSelector((state) => state.session?.server, shallowEqual) ?? EMPTY_OBJ;
  const lat = Number(position?.latitude ?? position?.lat);
  const lng = Number(position?.longitude ?? position?.lng);

  const { address, parts } = useGoogleAddressStatus(lat, lng, server, { priority: 10 });

  return { address, parts, loading: false };
};
