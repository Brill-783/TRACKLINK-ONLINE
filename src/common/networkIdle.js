/*
 * Knows when the app has finished loading its data.
 * Wraps window.fetch once and counts requests that are still running, so a page can
 * stay behind its skeleton until everything it asked for has arrived.
 * No page needs to change: whatever a page fetches while it is opening is waited for.
 */

let pending = 0;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(pending));

const install = () => {
  if (typeof window === 'undefined' || window.__tlFetchTracked) return;
  window.__tlFetchTracked = true;
  const original = window.fetch.bind(window);

  window.fetch = (...args) => {
    pending += 1;
    notify();
    const done = () => {
      pending = Math.max(0, pending - 1);
      notify();
    };
    let request;
    try {
      request = original(...args);
    } catch (error) {
      done();
      throw error;
    }
    request.then(done, done);
    return request;
  };
};

install();

/**
 * Keeps the app "busy" until the returned release function is called.
 * Used for things that are not fetch() calls, such as a lazy page chunk downloading.
 */
export const holdIdle = () => {
  let released = false;
  pending += 1;
  notify();
  return () => {
    if (released) return;
    released = true;
    pending = Math.max(0, pending - 1);
    notify();
  };
};

/**
 * Resolves when no request has been running for `quietMs`, but never sooner than
 * `minMs` (so the skeleton does not just flash) and never later than `maxMs`
 * (so a slow or endless request cannot trap the person on the skeleton).
 * Returns { promise, cancel }.
 */
export const waitForNetworkIdle = ({ minMs = 0, quietMs = 30, maxMs = 3500 } = {}) => {
  let finished = false;
  let quietTimer = null;
  let resolveFn;
  const startedAt = Date.now();

  const promise = new Promise((resolve) => {
    resolveFn = resolve;
  });

  const cleanup = () => {
    listeners.delete(check); // eslint-disable-line no-use-before-define
    clearTimeout(quietTimer);
    clearTimeout(maxTimer); // eslint-disable-line no-use-before-define
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    cleanup();
    resolveFn();
  };

  function check(count) {
    if (finished) return;
    clearTimeout(quietTimer);
    if (count > 0) return;
    const wait = Math.max(quietMs, minMs - (Date.now() - startedAt));
    quietTimer = setTimeout(() => {
      if (pending === 0) finish();
    }, wait);
  }

  const maxTimer = setTimeout(finish, maxMs);
  listeners.add(check);
  check(pending);

  return {
    promise,
    cancel: () => {
      finished = true;
      cleanup();
    },
  };
};
