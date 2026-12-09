import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `vite build` = web app for Vercel; `vite build --mode zip` = single offline index.html
export default defineConfig(({ mode }) => mode === 'zip'
  ? { base: './', plugins: [react(), tailwindcss(), viteSingleFile()], build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 100_000, outDir: 'dist-zip' } }
  : { base: '/', plugins: [react(), tailwindcss()], build: { chunkSizeWarningLimit: 5000 } })
