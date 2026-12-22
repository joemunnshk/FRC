// Copies the public files the iPhone and Android apps carry into dist-app.
// Everything except cards/ (over 800MB, loaded from the website) and the files
// only a web server or a link preview reads.
import { cpSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const LEAVE_OUT = new Set(['cards', 'share', 'og.jpg', '_headers', '_redirects', '.DS_Store'])
for (const name of readdirSync(join(root, 'public'))) {
  if (!LEAVE_OUT.has(name)) cpSync(join(root, 'public', name), join(root, 'dist-app', name), { recursive: true })
}
