// Per-account groups: each account sees only its own group choice for a unit.
// Stored in device.attributes.groupOverrides[userId]. Never affects other accounts.
export const getEffectiveGroupId = (device, userId, isAdmin = false) => {
  const override = device?.attributes?.groupOverrides?.[userId];
  if (Number(override) > 0) return Number(override);
  if (Number(override) < 0) return 0; // this account chose Ungrouped
  return isAdmin ? Number(device?.groupId) || 0 : 0;
};
export const withGroupOverride = (device, groupId, userId) => {
  const attributes = { ...(device?.attributes || {}) };
  if (userId == null) return attributes;
  attributes.groupOverrides = { ...attributes.groupOverrides, [userId]: Number(groupId) > 0 ? Number(groupId) : -1 };
  return attributes;
};
