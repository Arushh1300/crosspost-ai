import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5176,
    proxy: {
      // Only proxy actual Express backend routes — NOT /api/auth/* which are
      // handled by React Router inside the SPA.
      '/api/generate-captions': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      '/api/generate-hooks': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      // AI Content Optimizer — path kept as-is (backend route is /api/ai-optimize-content)
      '/api/ai-optimize-content': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
    },
  },
})
