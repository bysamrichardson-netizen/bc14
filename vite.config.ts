import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const appEntry = env.VITE_CLIENT_ONLY === 'true' ? 'src/AppClientOnly.tsx' : 'src/AppFull.tsx'

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '#app': path.resolve(__dirname, appEntry),
      },
    },
  }
})
