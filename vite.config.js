import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const backend = { target: 'http://localhost:8080', changeOrigin: true };

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: {
      '/api': backend,
      '/oauth2': backend,
      '/.well-known/openid-configuration': backend,
    },
  },
});
