import { execFileSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig, type ProxyOptions } from 'vite';

// tilos.hu's API sends no CORS headers, so the browser can only reach it through this proxy.
const proxy: Record<string, ProxyOptions> = {
  '/api': { target: 'https://tilos.hu', changeOrigin: true },
};

function version(): string {
  if (process.env.TILOS_VERSION) return process.env.TILOS_VERSION;
  try {
    return execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'development';
  }
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version()) },
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
});
