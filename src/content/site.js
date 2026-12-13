export const brand = {
  name: 'ZenMind',
  logo: '/zenmind-logo.svg',
  favicon: '/favicon.svg',
};

// Vite also imports this module before the client environment is available.
export const siteUrl = (import.meta.env?.VITE_SITE_URL || '').replace(/\/+$/, '');
