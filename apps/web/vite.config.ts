import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { tanstackRouter } from '@tanstack/router-plugin/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: '/',
  /* The iPhone and Android apps (apps/mobile). scripts/app-files.mjs copies in
     the public files they carry, because public/cards is over 800MB. */
  build: mode === 'app' ? { outDir: 'dist-app', copyPublicDir: false } : {},
  plugins: [
    mode === 'app' && {
      name: 'app-html',
      // The apps bundle their fonts (src/appStart.ts).
      transformIndexHtml: (html: string) =>
        html.replace(/<link\b[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>/g, ''),
    },
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
    }),
    react(),
  ],
}))
