import {
  ADMIN_PRIVILEGES,
  EMAIL_TAKEN_MESSAGE,
  MAX_NAME_LENGTH,
  PRE_ADMIN_UNITS_KEY,
  UNLIMITED_DEVICE_LIMIT,
  changeUnitLinks,
  fetchOrThrow,
  fetchUnits,
  isValidEmail,
  jsonRequest,
  normalizeEmail,
  parseDate,
  passwordIssue,
  safeAttributes,
  sanitizeText,
  toDateInput,
  withPreAdminUnits,
  writeOrThrow,
} from './clientUtils';
import { canAssignAdmin, canCreateClients, getCapabilities, isSuperAdmin } from './clientPolicy';

const readLatest = async (id, fallback = null) => {
  try {
    const user = await (await fetchOrThrow(`/api/users/${id}`)).json();
    if (!user || String(user.id) !== String(id)) throw new Error('Unexpected answer from the server.');
    return user;
  } catch (error) {
    if (fallback && (error.status === 405 || error.status === 501)) return fallback;
    throw error;
  }
};

/** Make sure the server session still belongs to the account shown on screen (other tab / "Login as user"). */
const assertSession = async (actor) => {
  let response;
  try {
    response = await fetch('/api/session', {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
  } catch {
    return; // network problem: let the real request report it
  }
  if (response.status === 401 || response.status === 404) {
    const expired = new Error('Your session has expired. Please log in again.');
    expired.status = 401;
    throw expired;
  }
  if (!response.ok) return;
  const user = await response.json().catch(() => null);
  if (user?.id && actor?.id && String(user.id) !== String(actor.id)) {
    throw new Error('You are signed in as a different account now (another tab or "Login as user"). Reload the page and try again.');
  }
};

/** An error that belongs to one form field, so the form can show it under that field. */
const fieldError = (field, message) => {
  const failure = new Error(message);
  failure.fields = { [field]: message };
  return failure;
};

/** Ask the server whether another client already uses this email (catches clients the page has not loaded). */
const assertEmailFree = async (email, excludeId) => {
  let list;
  try {
    list = await (await fetchOrThrow('/api/users')).json();
  } catch {
    return; // the real save will report any problem
  }
  if (!Array.isArray(list)) return;
  const taken = list.some((u) => normalizeEmail(u.email) === email && String(u.id) !== String(excludeId ?? ''));
  if (taken) throw fieldError('email', EMAIL_TAKEN_MESSAGE);
};

export const validateClient = (form, editing, users) => {
  const errors = {};
  const name = sanitizeText(form.name, MAX_NAME_LENGTH + 1);
  const email = normalizeEmail(form.email);

  if (!editing && !name) errors.name = 'Name is required';
  else if (name.length > MAX_NAME_LENGTH) errors.name = `Use at most ${MAX_NAME_LENGTH} characters`;

  if (!email) errors.email = 'Email is required';
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address, for example name@company.com';
  else if (users.some((u) => String(u.email || '').trim().toLowerCase() === email && String(u.id) !== String(editing?.id))) {
    errors.email = EMAIL_TAKEN_MESSAGE;
  }

  if (!editing && !form.password) errors.password = 'Password is required';
  else if (form.password) {
    const issue = passwordIssue(form.password);
    if (issue) errors.password = issue;
  }
  if (form.password && !form.confirm) errors.confirm = 'Confirm the password';
  else if (form.password && form.password !== form.confirm) errors.confirm = 'Passwords do not match';

  if (form.expiration && !parseDate(`${form.expiration}T23:59:00`)) errors.expiration = 'Enter a valid date';
  return errors;
};

export const saveClient = async (form, existing, actor) => {
  const name = sanitizeText(form.name, MAX_NAME_LENGTH);
  const email = normalizeEmail(form.email);

  await assertSession(actor);
  await assertEmailFree(email, existing?.id);

  let base = null;
  if (existing) {
    base = await readLatest(existing.id, existing);
    const caps = getCapabilities(actor, base);
    if (!caps.canEdit) throw new Error(caps.reasons.edit || 'You are not allowed to edit this client.');
    const self = String(base.id) === String(actor?.id);
    if (self && form.disabled) throw new Error('You cannot disable your own account.');
    if (self && base.administrator && !form.admin) throw new Error('You cannot remove your own administrator access.');
  } else if (!canCreateClients(actor)) {
    throw new Error('Your account cannot create clients.');
  }

  const wasAdmin = Boolean(base?.administrator);
  const wantsAdmin = Boolean(form.admin);
  if (wantsAdmin !== wasAdmin && !canAssignAdmin(actor)) {
    throw new Error('Only administrators can change administrator access.');
  }

  let expirationTime = null;
  if (form.expiration) {
    expirationTime = base && form.expiration === toDateInput(base.expirationTime)
      ? base.expirationTime
      : new Date(`${form.expiration}T23:59:00`).toISOString();
  }

  const attributes = {
    ...safeAttributes(base?.attributes),
    suppressAccountCreationEmail: true,
    sendAccountCreationEmail: false,
  };
  if (wantsAdmin && !wasAdmin && base?.id) {
    try {
      const linked = await fetchUnits(`userId=${base.id}`);
      Object.assign(attributes, withPreAdminUnits(attributes, linked.map((d) => d.id)));
    } catch {}
  }
  if (!wantsAdmin) delete attributes[PRE_ADMIN_UNITS_KEY];

  const superAdmin = isSuperAdmin(actor);

  // Admin-only fields are sent only when they really change (or when creating), so a normal
  // edit never trips the server's privilege checks and never resets an existing device limit.
  let privileged = {};
  if (superAdmin) {
    if (!base) {
      privileged = { administrator: wantsAdmin, deviceLimit: UNLIMITED_DEVICE_LIMIT, ...(wantsAdmin ? ADMIN_PRIVILEGES : {}) };
    } else if (wantsAdmin !== wasAdmin) {
      privileged = wantsAdmin
        ? { administrator: true, ...ADMIN_PRIVILEGES }
        : { administrator: false, deviceLimit: UNLIMITED_DEVICE_LIMIT, ...(base.userLimit < 0 ? { userLimit: 0 } : {}) };
    }
  }

  const payload = {
    ...(base || {}),
    name,
    email,
    ...(superAdmin || !base ? { disabled: Boolean(form.disabled) } : {}),
    ...(superAdmin || !base ? { expirationTime } : {}),
    ...privileged,
    ...(form.password ? { password: form.password } : {}),
    attributes,
  };
  if (!form.password) delete payload.password;

  let response;
  try {
    response = await writeOrThrow(
      base ? `/api/users/${base.id}` : '/api/users',
      jsonRequest(base ? 'PUT' : 'POST', payload),
    );
  } catch (error) {
    if (error?.duplicate) throw fieldError('email', EMAIL_TAKEN_MESSAGE);
    throw error;
  }
  return response.json();
};

export const deleteClient = async (target, actor) => {
  await assertSession(actor);

  let latest;
  try {
    latest = await readLatest(target.id, target);
  } catch (error) {
    if (error.status === 404) return;
    throw error;
  }

  const caps = getCapabilities(actor, latest);
  if (!caps.canDelete) throw new Error(caps.reasons.delete || 'You are not allowed to delete this client.');
  if (normalizeEmail(latest.email) !== normalizeEmail(target.email)) {
    throw new Error('This client changed in the meantime. Refresh the list and try again.');
  }

  try {
    await writeOrThrow(`/api/users/${latest.id}`, { method: 'DELETE' });
  } catch (error) {
    if (error.status !== 404) throw error;
  }
};

export const setClientDisabled = async (target, disabled, actor) => {
  await assertSession(actor);

  const latest = await readLatest(target.id, target);
  const caps = getCapabilities(actor, latest);
  if (!caps.canToggle) throw new Error(caps.reasons.toggle || 'You are not allowed to change this client.');
  if (Boolean(latest.disabled) === disabled) return latest;
  const response = await writeOrThrow(`/api/users/${latest.id}`, jsonRequest('PUT', { ...latest, disabled }));
  return response.json();
};

export const syncClientUnits = async (userId, chosenIds, isEdit) => {
  const linked = isEdit ? await fetchUnits(`userId=${userId}`) : [];
  const linkedIds = new Set(linked.map((d) => d.id));
  const target = new Set(chosenIds);
  await changeUnitLinks('POST', userId, chosenIds.filter((id) => !linkedIds.has(id)));
  await changeUnitLinks('DELETE', userId, linked.map((d) => d.id).filter((id) => !target.has(id)));
  return chosenIds.length ? fetchUnits(`userId=${userId}`) : [];
};