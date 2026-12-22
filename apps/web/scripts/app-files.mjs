// Copies the public files the iPhone and Android apps carry into dist-app.
// A named list, so a folder added to the website does not end up in the apps
// unnoticed. cards/ is over 800MB and is loaded from the website instead.
import { cpSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
for (const name of ['card-data', 'history', 'favicon.svg', 'apple-touch-icon.png']) {
  cpSync(join(root, 'public', name), join(root, 'dist-app', name), { recursive: true })
}
