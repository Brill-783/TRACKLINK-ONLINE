export const ENVIRONMENTS = {
  local: {
    id: 'local',
    label: 'Local Development',
    apiBaseUrl: 'http://127.0.0.1:18082',
    wsBaseUrl: 'ws://127.0.0.1:18082',
  },
  production: {
    id: 'production',
    label: 'Production',
    apiBaseUrl: 'https://portal.tracclink.online',
    wsBaseUrl: 'wss://portal.tracclink.online',
  },
};

const isProductionBuild = Boolean(import.meta.env?.PROD);

export const DEFAULT_ENVIRONMENT_ID = isProductionBuild ? 'production' : 'local';

export function getEnvironment(id) {
  return ENVIRONMENTS[id] || ENVIRONMENTS[DEFAULT_ENVIRONMENT_ID];
}

export function getApiBaseUrl(id) {
  return getEnvironment(id).apiBaseUrl;
}

export function getWsBaseUrl(id) {
  return getEnvironment(id).wsBaseUrl;
}

export function getApiUrl(path, id) {
  const base = getApiBaseUrl(id);
  const normalizedPath = String(path || '').replace(/^\//, '');
  return `${base}/${normalizedPath}`;
}

export function getSocketUrl(id) {
  return `${getWsBaseUrl(id)}/api/socket`;
}
