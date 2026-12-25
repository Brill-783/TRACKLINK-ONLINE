export const EMPTY_EXTRA = { key: '', value: '' };
export const EMPTY_CHILD = { name: '', port: '' };

const isValidPort = (n) => Number.isInteger(n) && n >= 1 && n <= 65535;

export const digitsOnly = (value) => String(value ?? '').replace(/[^0-9]/g, '').slice(0, 5);

export const statusLabel = (active) => (active ? 'Active' : 'Inactive');

export const matchesQuery = (item, query) => {
  if (!query) return true;
  const q = String(query).toLowerCase().trim();
  const childHit = (item.childPorts || []).some(
    (c) =>
      String(c.name || '').toLowerCase().includes(q) ||
      String(c.port || '').toLowerCase().includes(q)
  );
  return (
    childHit ||
    [item.port, item.name, statusLabel(item.active)].some((field) =>
      String(field ?? '').toLowerCase().includes(q)
    )
  );
};

const sortValue = (item, key) => (key === 'extra' ? item.extra.length : item[key]);

export const sortPorts = (list, key, dir) => {
  const direction = dir === 'asc' ? 1 : -1;

  return [...list].sort((a, b) => {
    const x = sortValue(a, key);
    const y = sortValue(b, key);

    if (typeof x === 'string') return x.localeCompare(y) * direction;
    return (Number(x) - Number(y)) * direction;
  });
};

/**
 * Validates the dialog form. Returns { error } or { payload }.
 * `others` = every existing port except the one being edited.
 */
export const buildPayload = (form, others) => {
  const name = String(form?.name || '').trim();
  const port = Number(form?.port);

  if (!name) return { error: 'Please enter a name.' };
  if (!isValidPort(port)) {
    return { error: 'Please enter a valid port number between 1 and 65535.' };
  }

  const extra = (form?.extraRows || [])
    .map((row) => ({
      key: String(row?.key || '').trim(),
      value: String(row?.value || '').trim(),
    }))
    .filter((row) => row.key || row.value);

  if (extra.some((row) => !row.key)) {
    return { error: 'Each extra item needs a name.' };
  }

  if (new Set(extra.map((row) => row.key)).size !== extra.length) {
    return { error: 'Extra item names must be unique.' };
  }

  const childPorts = (form?.childRows || [])
    .filter((row) => String(row?.name || '').trim() || String(row?.port || '').trim())
    .map((row) => ({
      name: String(row?.name || '').trim(),
      port: Number(row?.port),
    }));

  if (childPorts.some((child) => !child.name || !isValidPort(child.port))) {
    return { error: 'Each child port needs a name and a valid port number.' };
  }

  const numbers = [port, ...childPorts.map((child) => child.port)];

  if (new Set(numbers).size !== numbers.length) {
    return { error: 'Main port and child ports must use different numbers.' };
  }

  const taken = new Set(
    (others || []).flatMap((item) => [
      Number(item.port),
      ...(item.childPorts || []).map((child) => Number(child.port)),
    ])
  );

  if (numbers.some((n) => taken.has(n))) {
    return { error: 'One or more of these port numbers are already in use.' };
  }

  return {
    payload: {
      name,
      port,
      active: Boolean(form?.active),
      extra,
      childPorts,
      allowInvalidCoordinates: Boolean(form?.allowInvalid),
    },
  };
};