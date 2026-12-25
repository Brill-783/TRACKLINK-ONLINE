import { useState, useCallback, useEffect, useRef } from 'react';
import {
  getAccountStorageScope,
  readAccountStorage,
  writeAccountStorage,
  subscribeAccountStorage,
} from './accountStorage';

// Authenticated settings live under tl_account_<userId>__<key>; the guest
// (login page) keeps plain localStorage behaviour.
const readPlain = (key) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writePlain = (key, value) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // storage full or unavailable
  }
};

const readPersisted = (key, defaultValue) => {
  try {
    if (getAccountStorageScope() !== null) {
      const scoped = readAccountStorage(key);
      if (scoped !== null) return JSON.parse(scoped);
      // one-time migration of a legacy global value into this account's scope
      const legacy = readPlain(key);
      if (legacy !== null) {
        writeAccountStorage(key, legacy);
        window.localStorage.removeItem(key);
        return JSON.parse(legacy);
      }
      return defaultValue;
    }
    const item = readPlain(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
};

export default function usePersistedState(key, defaultValue) {
  const [value, setValue] = useState(() => readPersisted(key, defaultValue));
  const defaultRef = useRef(defaultValue);
  defaultRef.current = defaultValue;

  useEffect(
    () => subscribeAccountStorage(() => setValue(readPersisted(key, defaultRef.current))),
    [key],
  );

  const setPersistedValue = useCallback(
    (newValue) => {
      setValue((prev) => {
        const next = typeof newValue === 'function' ? newValue(prev) : newValue;
        const serialized = JSON.stringify(next);
        if (getAccountStorageScope() !== null) writeAccountStorage(key, serialized);
        else writePlain(key, serialized);
        return next;
      });
    },
    [key],
  );

  return [value, setPersistedValue];
}
