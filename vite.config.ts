import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5180,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5181',
        /* changeOrigin must stay false: the API rejects a mutating request whose
           Origin does not match its Host, and rewriting the Host to the proxy
           target would make every save look cross-site. */
        changeOrigin: false,
      },
    },
  },
})