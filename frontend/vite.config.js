import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: {
    // genlayer-js / viem sometimes reference process.env; keep it safe in browser.
    'process.env': {},
  },
})
