// Stable identifiers for browser preferences and existing platform overrides.
const namespace = 'zenmind';

export const brand = {
  name: 'ZenMind',
  logo: `/${namespace}-logo.svg`,
  themeStorageKey: `${namespace}:theme`,
  platformOverrideKey: `__${namespace.toUpperCase()}_PLATFORM_OVERRIDE__`,
  repository: 'https://github.com/linlay/zenmind',
  favicon: '/favicon.svg',
};

// Set to '' when the deployment only supports first-party login.
export const externalLoginPath = '/auth/google/start';

// Vite also imports this module before the client environment is available.
export const siteUrl = (import.meta.env?.VITE_SITE_URL || '').replace(/\/+$/, '');
