import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const { module: { isInAppBrowser } } =
  await runnerImport(fileURLToPath(new URL('../src/lib/inAppBrowser.ts', import.meta.url)))

const webkit = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15'
const safari = webkit + ' Version/26.0 Mobile/15E148 Safari/604.1'
const chrome = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/135.0 Mobile Safari/537.36'

test('regular browsers retain their existing spacing', () => {
  for (const ua of [safari, safari.replace('Version/', 'CriOS/'), chrome, 'Mozilla/5.0 (Macintosh)']) {
    assert.equal(isInAppBrowser(ua, false), false, ua)
  }
})

test('embedded browsers with no host name and Telegram with Safari identification', () => {
  assert.ok(isInAppBrowser(webkit + ' Mobile/15E148', false))
  assert.ok(isInAppBrowser(chrome.replace('Pixel 9)', 'Pixel 9; wv)'), false))
  assert.ok(isInAppBrowser(safari, true))
})

test('host markers on otherwise standard browser strings', () => {
  for (const marker of ['Instagram 300', '[FBAN/FBIOS]', '[FBAN/MessengerForiOS]', 'Line/14', 'MicroMessenger/8', 'TikTok/1', 'GSA/344']) {
    for (const ua of [safari, chrome]) assert.ok(isInAppBrowser(ua + ' ' + marker, false), marker)
  }
})
