import { defineConfig } from 'vite'
export default defineConfig({
  base: './', esbuild: { jsx: 'automatic' },
  build: { target: 'chrome87', chunkSizeWarningLimit: 750 },
})
