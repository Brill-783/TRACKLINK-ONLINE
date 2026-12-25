
export const MAP_PANEL_PATHS = new Set([
  '/objects',
  '/alerts',
  '/history',
  '/geofences',
]);

export const isPathActive = (item, pathname) => {
  if (!item?.path) return false;

  return (
    pathname === item.path ||
    pathname.startsWith(`${item.path}/`)
  );
};

const ROUTES = [
  { key: 'Home', title: 'Home', path: '/home', icon: 'home' },
  { key: 'divider-main', divider: true },

  { key: 'admin', title: 'Clients', path: '/admin', icon: 'clients', adminOnly: true },
  { key: 'Objects', title: 'Objects', path: '/objects', icon: 'objects' },
  { key: 'Alerts', title: 'Alerts', path: '/alerts', icon: 'alerts' },
  { key: 'History', title: 'History', path: '/history', icon: 'history' },
  { key: 'Geofences', title: 'Geofences', path: '/geofences', icon: 'geofences' },
  { key: 'reports', title: 'Reports', path: '/reports', icon: 'reports' },

  { key: 'divider-manage', divider: true },

  { key: 'groups', title: 'Groups', path: '/groups', icon: 'groups' },
  { key: 'drivers', title: 'Drivers', path: '/drivers', icon: 'drivers' },
  { key: 'cameras', title: 'Camera / Media', path: '/media', icon: 'cameras' },
  { key: 'maintenance', title: 'Maintenance', path: '/maintenances', icon: 'maintenance' },
  { key: 'notifications', title: 'Notifications', path: '/notifications', icon: 'notifications' },

  { key: 'divider-admin', divider: true, adminOnly: true },

  { key: 'logs', title: 'Logs', path: '/logs', icon: 'logs', adminOnly: true },
  { key: 'commands', title: 'Send command', path: '/commands', icon: 'commands', adminOnly: true },
  { key: 'ports', title: 'Tracking Ports', path: '/ports', icon: 'ports', adminOnly: true, fullPage: true },
  { key: 'channels', title: 'Network channels', path: '/channels', icon: 'channels', adminOnly: true, fullPage: true },
  { key: 'languages', title: 'Language', path: '/languages', icon: 'language' },
  { key: 'server', title: 'Server system', subtitle: 'Storage, data cleanup & access', path: '/server', icon: 'server', adminOnly: true, fullPage: true },
];

export const buildNavigationRoutes = ({ isAdmin = false } = {}) =>
  ROUTES.filter((item) => isAdmin || !item.adminOnly);

export const flattenNavigation = (items = []) => {
  const out = [];

  const pushDivider = (key, inset = true) => {
    if (out.length === 0 || out[out.length - 1].divider) return;

    out.push({ key, divider: true, inset });
  };

  items.forEach((item) => {
    if (item.divider) {
      pushDivider(item.key, item.inset);
    } else if (item.children?.length) {
      pushDivider(`${item.key}-start`);
      out.push(...item.children);
      pushDivider(`${item.key}-end`);
    } else {
      out.push(item);
    }
  });

  while (out.length && out[out.length - 1].divider) {
    out.pop();
  }

  return out;
};

const navigationRoutes = buildNavigationRoutes({ isAdmin: true });

export default navigationRoutes;
