import { defineConfig, mergeConfig } from 'vite'
import base from './vite.config'

export default mergeConfig(
  base,
  defineConfig({
    ssr: { target: 'node', noExternal: true },
    build: { copyPublicDir: false, ssr: 'src/entry-server.tsx', outDir: 'dist-ssr', emptyOutDir: true },
  }),
)
