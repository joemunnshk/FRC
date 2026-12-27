import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { tanstackRouter } from '@tanstack/router-plugin/vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
    }),
    // List views need an open-question flag. Prose, credits and alternate
    // photos already travel with each card's detail bundle.
    {
      name: 'compact-gallery',
      enforce: 'pre',
      apply: 'build',
      transform(code, id, options) {
        if (options?.ssr || !id.endsWith('/src/data/cards.json')) return
        const cards = JSON.parse(code) as Record<string, unknown>[]
        for (const card of cards) {
          if (card.note && card.noteKind !== 'info') card.openQuestion = true
          delete card.credit
          delete card.extraImages
          card.note = ''
        }
        return JSON.stringify(cards)
      },
    },
    react(),
  ],
})
