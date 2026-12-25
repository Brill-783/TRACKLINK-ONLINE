import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { loadInitialData, resetInitialData } from './initialData';

// Starts the first-data load as soon as a user is known. ProtectedRoute joins the same
// load (see initialData.js), so devices, positions, groups and geofences are downloaded once.
const PreloadController = () => {
  const dispatch = useDispatch();
  const userId = useSelector((state) => state.session?.user?.id ?? null);
  const hadUser = useRef(false);

  useEffect(() => {
    if (!userId) {
      // Only reset on a real sign-out. Resetting on the first render (no user yet)
      // would throw away a load that ProtectedRoute has already started.
      if (hadUser.current) {
        hadUser.current = false;
        resetInitialData();
      }
      return;
    }
    hadUser.current = true;
    loadInitialData(dispatch, userId);
  }, [userId, dispatch]);

  return null;
};

export default PreloadController;
