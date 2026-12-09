import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(['index', 'records', 'guide', 'turtle-preview']
        .map(name => [name, resolve(import.meta.dirname, name + '.html')])),
    },
  },
})
