import { defineConfig } from 'vite';

const arenaPreviewHosts = ['.e2b.app'];

export default defineConfig({
  base: './',
  server: {
    host: true,
    allowedHosts: arenaPreviewHosts,
  },
  preview: {
    host: true,
    allowedHosts: arenaPreviewHosts,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 1100,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
    clearMocks: true,
  },
});
