import { isUserExpired } from './clientUtils';

const sameId = (a, b) => a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);

export const isSuperAdmin = (user) => Boolean(user?.administrator) && !user?.readonly;
export const isManager = (user) => !user?.administrator && Boolean(user?.userLimit) && !user?.readonly;

export const canCreateClients = (actor) => isSuperAdmin(actor) || isManager(actor);
export const canAssignAdmin = (actor) => isSuperAdmin(actor);

export const getCapabilities = (actor, target) => {
  const reasons = { edit: '', delete: '', login: '', toggle: '' };
  if (!actor?.id || !target?.id) {
    const none = 'Not available';
    return { canEdit: false, canDelete: false, canLogin: false, canToggle: false, reasons: { edit: none, delete: none, login: none, toggle: none } };
  }

  const self = sameId(actor.id, target.id);
  const superAdmin = isSuperAdmin(actor);
  const manager = isManager(actor);
  const manageable = self || superAdmin || (manager && !target.administrator);

  if (!manageable) {
    const why = manager ? 'Only administrators can manage administrators' : 'Your account cannot manage clients';
    reasons.edit = why;
    reasons.delete = why;
    reasons.login = why;
    reasons.toggle = why;
  }

  if (self) {
    reasons.delete = 'You cannot delete your own account';
    reasons.login = 'This is your account';
    reasons.toggle = 'You cannot disable your own account';
  } else if (manageable) {
    if (target.disabled) reasons.login = 'Account is disabled';
    else if (isUserExpired(target)) reasons.login = 'Account has expired';
  }

  return {
    canEdit: !reasons.edit,
    canDelete: !reasons.delete,
    canLogin: !reasons.login,
    canToggle: !reasons.toggle,
    reasons,
  };
};
