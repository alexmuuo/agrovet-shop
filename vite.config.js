import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    server: {
      // The site calls the API on its own origin ("/api"). While developing
      // locally, forward those requests to the live site. To use a local Flask
      // server instead, set VITE_DEV_API_PROXY=http://127.0.0.1:5000 in
      // .env.local.
      proxy: {
        '/api': {
          target: env.VITE_DEV_API_PROXY || 'https://headmasterliquors.vercel.app',
          changeOrigin: true,
        },
      },
    },
  }
})
