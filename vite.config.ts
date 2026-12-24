import { loadEnv } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import { playwright } from '@vitest/browser-playwright'
import solid from 'vite-plugin-solid'
import devtools from 'solid-devtools/vite'
import { sentryVitePlugin } from '@sentry/vite-plugin'
import { VitePWA } from 'vite-plugin-pwa'

// noinspection ES6PreferShortImport
import { Icons } from './src/components/material/Icon'

export default defineConfig({
  plugins: [
    devtools(),
    solid({
      ssr: false,
    }),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Openpilot Connect',
        short_name: 'Connect',
        description: 'manage your device experience',
        background_color: '#131318',
        theme_color: '#131318',
        start_url: '/',
        id: '/',
      },
      pwaAssets: {
        config: true,
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp}'],
        globIgnores: ['config.js'],
        navigateFallbackDenylist: [/^\/config\.js$/, /^\/healthz$/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets',
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              cacheableResponse: {
                statuses: [0, 200],
              },
              expiration: {
                maxAgeSeconds: 365 * 24 * 60 * 60,
                maxEntries: 30,
              },
            },
          },
        ],
      },
    }),
    {
      name: 'inject-material-symbols',
      transformIndexHtml(html) {
        const icons = Icons.toSorted().join(',')
        return {
          html,
          tags: [
            {
              tag: 'link',
              attrs: {
                rel: 'stylesheet',
                href: `https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0..1,0&icon_names=${icons}&display=block`,
              },
              injectTo: 'head',
            },
          ],
        }
      },
    },
    // put the Sentry plugin after all other plugins
    sentryVitePlugin({
      org: 'commaai',
      project: 'new-connect',
      telemetry: false,
    }),
  ],
  server: {
    port: 3000,
  },
  build: {
    target: 'esnext',
    sourcemap: 'hidden', // must be turned on for Sentry
  },
  resolve: {
    alias: {
      '~': '/src',
    },
  },
  test: {
    environment: 'node',
    projects: [
      {
        extends: true,
        test: {
          include: ['src/**/*.{test,spec}.ts', 'src/**/*.unit.{test,spec}.ts'],
          exclude: [...configDefaults.exclude, '**/*.browser.{test,spec}.{ts,tsx}'],
          name: 'unit',
          environment: 'node',
          env: loadEnv('development', '.'),
        },
      },
      {
        extends: true,
        optimizeDeps: {
          include: ['@sentry/solid', 'solid-devtools/setup'],
        },
        test: {
          include: ['**/*.browser.{test,spec}.{ts,tsx}'],
          name: 'browser',
          environment: 'node',
          includeTaskLocation: true,
          browser: {
            provider: playwright(),
            enabled: true,
            headless: true,
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
})
