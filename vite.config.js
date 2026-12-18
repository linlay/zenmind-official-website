import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { brand } from './src/content/site.js';
import { zh } from './src/content/zh.js';

function siteMetadata(mode) {
  const { VITE_SITE_URL = '' } = loadEnv(mode, process.cwd(), 'VITE_SITE_URL');
  const values = {
    lang: zh.code,
    title: zh.seo.title,
    description: zh.seo.description,
    url: VITE_SITE_URL.replace(/\/+$/, ''),
    name: brand.name,
    favicon: brand.favicon,
  };
  return {
    name: 'site-metadata',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/\{\{(\w+)\}\}/g, (_, key) =>
          values[key].replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
        );
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const { DEV_API_UPSTREAM } = loadEnv(mode, process.cwd(), 'DEV_API_UPSTREAM');
  const backend = { target: DEV_API_UPSTREAM || 'http://localhost:8080', changeOrigin: true };
  return {
    plugins: [react(), siteMetadata(mode)],
    server: {
      host: true,
      proxy: {
        '/api': backend,
        '/oauth2': backend,
        '/.well-known/openid-configuration': backend,
      },
    },
  };
});
