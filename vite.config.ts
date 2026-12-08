import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  define: { __LOCAL_WORKSPACE__: 'false' },
  plugins: [react()],
})
