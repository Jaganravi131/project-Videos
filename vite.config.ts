import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative asset paths so the same build works from a web server and from
  // inside the Android APK (served by WebViewAssetLoader).
  base: './',
  plugins: [react()],
  build: {
    // Keeps optional chaining and nullish coalescing out of the bundle so it
    // runs on older Android System WebView versions.
    target: 'es2017',
    sourcemap: false,
  },
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
