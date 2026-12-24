import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // lets the build run from any folder or static host
  server: { host: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
