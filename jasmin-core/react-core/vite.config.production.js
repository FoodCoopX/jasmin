import { defineConfig, mergeConfig } from 'vite'
import baseConfig from './vite.config.js'

// Writes /build.json with this build's id (VITE_BUILD_ID, set by the Docker
// build), which running apps compare with their own to offer a reload.
const buildIdFile = () => ({
  name: 'build-id-file',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'build.json',
      source: JSON.stringify({ build_id: process.env.VITE_BUILD_ID ?? '' }),
    })
  },
})

// The production build (`npm run build`): the dev config's plugins, defines
// and aliases, plus the build settings.
export default mergeConfig(
  baseConfig,
  defineConfig({
    plugins: [buildIdFile()],
    build: {
      minify: 'terser',
      terserOptions: {
        compress: {
          drop_console: true,
          drop_debugger: true,
        },
        mangle: {
          safari10: true,
        },
      },
      rollupOptions: {
        output: {
          // Function form is required under Vite 5/6 — the historical
          // object form silently produces an empty ``vendor-react``
          // chunk (the chunk file emits, but React + React-DOM end up
          // inlined into the main app chunk instead of split out).
          manualChunks(id) {
            // One chunk per language, named explicitly: an un-named dynamic
            // import is named after its module's basename, and every locale
            // barrel is ``locales/<lng>/index.ts``, so they would all collide
            // on ``index``. Only ``de`` is statically reachable, so only
            // ``locale-de`` reaches the boot path.
            const locale = id.match(/\/shared\/i18n\/locales\/([a-z]{2})\//)
            if (locale) return `locale-${locale[1]}`
            // ~450 kB gzip, and only about a fifth of it is @react-pdf
            // itself: the bulk is fontkit, pdfkit and yoga-layout's wasm,
            // which it pulls in. Naming the chunk keeps that whole stack
            // behind the lazy PDF routes instead of duplicating it across
            // every page chunk that touches a PDF.
            if (id.includes('node_modules/@react-pdf/')) return 'vendor-pdf'
            if (id.includes('node_modules/react-router')) return 'vendor-router'
            if (
              id.includes('node_modules/axios/') ||
              id.includes('node_modules/@tanstack/react-query')
            ) {
              return 'vendor-api'
            }
            // Ant Design's core gets a chunk of its own, so it stays cached
            // across releases: the config provider, which the app root
            // renders, and what Rollup pulls in with it (the CSS-in-JS
            // runtime, the theme, rc-util). Its components are left to
            // Rollup, which puts each with what uses it: the shell's with the
            // boot code, the rest with the lazy pages (one shared chunk where
            // several use it), so the date picker, tables and trees don't
            // load at boot.
            if (id.endsWith('/node_modules/antd/es/config-provider/index.js')) {
              return 'vendor-antd'
            }
            // Match ``react`` + ``react-dom`` but NOT ``react-router``,
            // ``react-i18next``, ``react-pdf``, etc.
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/')
            ) {
              return 'vendor-react'
            }
          },
          chunkFileNames: 'assets/js/[name]-[hash].js',
          entryFileNames: 'assets/js/[name]-[hash].js',
          assetFileNames: 'assets/[ext]/[name]-[hash].[ext]',
        },
      },
      // The PDF stack's lazy chunk is well over Vite's default warning size.
      chunkSizeWarningLimit: 1800,
    },
  }),
)
