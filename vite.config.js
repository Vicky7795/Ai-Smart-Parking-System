import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API_TARGET = process.env.VITE_API_PROXY || 'http://localhost:5000'
const YOLO_TARGET = process.env.VITE_YOLO_PROXY || 'http://localhost:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: API_TARGET,
        changeOrigin: true,
        secure: false
      },
      // Proxy /yolo/* to the Python YOLO inference service on port 8000.
      // The frontend calls /yolo/detect and /yolo/health — Vite strips the
      // /yolo prefix and forwards the request to Flask.
      '/yolo': {
        target: YOLO_TARGET,
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/yolo/, '')
      }
    }
  }
})
