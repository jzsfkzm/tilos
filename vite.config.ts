import react from '@vitejs/plugin-react';
import { defineConfig, type ProxyOptions } from 'vite';

// tilos.hu's API sends no CORS headers, so the browser can only reach it through this proxy.
const proxy: Record<string, ProxyOptions> = {
  '/api': { target: 'https://tilos.hu', changeOrigin: true },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
});
