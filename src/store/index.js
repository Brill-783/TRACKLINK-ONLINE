import { configureStore, createSlice } from '@reduxjs/toolkit';
import { sanitizeServer } from '../brand';

const initialState = {
  user: null,
  server: null,
  initialized: false,
  socketConnected: false,
};

const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    updateUser(state, action) {
      state.user = action.payload;
    },
    updateServer(state, action) {
      state.server = sanitizeServer(action.payload);
    },
    updateSocket(state, action) {
      state.socketConnected = Boolean(action.payload);
    },
    setInitialized(state, action) {
      state.initialized = action.payload ?? true;
    },
    clearSession(state) {
      state.user = null;
      state.server = null;
      state.initialized = true;
      state.socketConnected = false;
    },
  },
});

const normalizeItems = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') return Object.values(payload);
  return [];
};

const createEntitySlice = (name, keyField = 'id') =>
  createSlice({
    name,
    initialState: {
      items: {},
      selectedId: null,
    },
    reducers: {
      refresh(state, action) {
        const next = {};
        normalizeItems(action.payload).forEach((item) => {
          const key = item?.[keyField];
          if (item && key != null) {
            next[key] = item;
          }
        });
        state.items = next;
      },
      add(state, action) {
        normalizeItems(action.payload).forEach((item) => {
          const key = item?.[keyField];
          if (item && key != null) {
            state.items[key] = { ...(state.items[key] || {}), ...item };
          }
        });
      },
      update(state, action) {
        normalizeItems(action.payload).forEach((item) => {
          const key = item?.[keyField];
          if (item && key != null) {
            state.items[key] = { ...(state.items[key] || {}), ...item };
          }
        });
      },
      remove(state, action) {
        const id = action.payload;
        if (id != null) {
          delete state.items[id];
        }
      },
      selectId(state, action) {
        state.selectedId = action.payload ?? null;
      },
    },
  });

const devicesSlice = createEntitySlice('devices', 'id');
const groupsSlice = createEntitySlice('groups', 'id');
const usersSlice = createEntitySlice('users', 'id');
const driversSlice = createEntitySlice('drivers', 'id');
const positionsSlice = createEntitySlice('positions', 'deviceId');
const geofencesSlice = createEntitySlice('geofences', 'id');

export const sessionActions = sessionSlice.actions;
export const devicesActions = devicesSlice.actions;
export const groupsActions = groupsSlice.actions;
export const usersActions = usersSlice.actions;
export const driversActions = driversSlice.actions;
export const positionsActions = positionsSlice.actions;
export const geofencesActions = geofencesSlice.actions;

const store = configureStore({
  reducer: {
    session: sessionSlice.reducer,
    devices: devicesSlice.reducer,
    groups: groupsSlice.reducer,
    users: usersSlice.reducer,
    drivers: driversSlice.reducer,
    positions: positionsSlice.reducer,
    geofences: geofencesSlice.reducer,
  },
});

export default store;