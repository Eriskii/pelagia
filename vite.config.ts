import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  server: { port: 5188, strictPort: true, hmr: false },
  build: {
    target: 'es2022', chunkSizeWarningLimit: 4000,
    rollupOptions: { input: { main: 'index.html' } },
  },
})
