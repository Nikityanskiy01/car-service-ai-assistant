import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: false,
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    coverage: {
      enabled: !!process.env.CI,
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: [
        'src/i18n/**/*.{ts,tsx}',
        'src/auth/**/*.{ts,tsx}',
        'src/features/booking/**/*.{ts,tsx}',
        'src/features/client-cases/**/*.ts',
        'src/features/consultations/**/*.ts',
      ],
      exclude: [
        'src/**/*.test.*',
        'src/test/**',
        'src/**/*.stories.*',
        'src/**/types.ts',
        'src/features/consultations/bookingPrefill.ts',
      ],
      thresholds: {
        lines: 70,
        statements: 70,
        functions: 50,
        branches: 50,
      },
    },
  },
});
