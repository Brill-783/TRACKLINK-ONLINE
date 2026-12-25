import {
  devicesActions,
  positionsActions,
  groupsActions,
  geofencesActions,
} from '../store';

/*
 * Loads the first data into the store ONE time per signed-in user.
 * PreloadController starts it, ProtectedRoute waits for it, and because both use
 * the same promise nothing is downloaded twice. The skeleton stays on screen until
 * it finishes, so the page that replaces it already has its data.
 */

const ENDPOINTS = [
  { url: '/api/devices', action: devicesActions.refresh },
  { url: '/api/positions', action: positionsActions.refresh },
  { url: '/api/groups', action: groupsActions.refresh },
  { url: '/api/geofences', action: geofencesActions.refresh },
];

const TIMEOUT_MS = 15000;

let inflight = null;
let loadedFor = null;

const fetchJsonArray = async (url, signal) => {
  try {
    const response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = await response.json();
    return Array.isArray(data) ? data : null;
  } catch (error) {
    if (error?.name !== 'AbortError') {
      console.warn(`[TrackLink] Could not preload ${url}:`, error);
    }
    return null;
  }
};

const run = async (dispatch) => {
  const controller = new AbortController();
  // A slow server or an empty account must never keep the skeleton up forever.
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    // Dispatch each endpoint the moment it arrives. Never wait for all of
    // them: one slow endpoint must not hold back devices/positions that
    // are already here, otherwise the skeleton finishes on empty data.
    const save = (action, data) => {
      if (!data || typeof action !== 'function') return;
      dispatch(action(data));
    };
    const loadOne = async ({ url, action }) => {
      save(action, await fetchJsonArray(url, controller.signal));
    };
    // Devices + positions together first: names and markers arrive together,
    // no Device #1 / Unnamed unit. Groups/geofences continue in background.
    const priority = ENDPOINTS.slice(0, 2);
    const background = ENDPOINTS.slice(2);
    background.forEach((endpoint) => { loadOne(endpoint).catch(() => {}); });
    const results = await Promise.all(
      priority.map(({ url }) => fetchJsonArray(url, controller.signal)),
    );
    // Saved in order, devices first, so a position never shows before its name.
    priority.forEach(({ action }, i) => save(action, results[i]));
  } finally {
    clearTimeout(timer);
  }
};

/** Start (or join) the first-data load for this user. Always resolves, never throws. */
export const loadInitialData = (dispatch, userId) => {
  // Join a load already running, even if it was started before the user id
  // was known (ProtectedRoute starts it immediately, in parallel with the
  // session check, so fetching happens DURING the skeleton). Starting a
  // second load here is what made data begin only after the skeleton.
  if (inflight && (loadedFor === userId || loadedFor === null || !userId)) {
    if (userId) loadedFor = userId;
    return inflight;
  }
  loadedFor = userId ?? null;
  inflight = run(dispatch).catch(() => {});
  return inflight;
};

/** Call on sign-out so the next user gets a fresh load. */
export const resetInitialData = () => {
  inflight = null;
  loadedFor = null;
};