// The ONE place that decides what a unit is called, on every page
// (list, map label, popup, status card, reports...).

const PLACEHOLDER_NAME = /^(unit|vehicle|device|object)\s*#?\s*\d+$/i;

const clean = (value) => {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  return text && !PLACEHOLDER_NAME.test(text) ? text : '';
};

export const getDeviceName = (device, position) =>
  clean(device?.name) ||
  clean(device?.attributes?.plate) ||
  clean(device?.uniqueId) ||
  clean(position?.deviceName) ||
  ''; // not loaded yet: show no label, never a made-up one

export default getDeviceName;