#!/usr/bin/env node
/**
 * Renders a fast-paced 20-25s vertical YouTube Short (1080x1920, 30fps) with:
 *   - Brisk neural voiceover (+14% rate, silence-trimmed)
 *   - 9 to 11 rapid visual cuts (~1.8-2.3s per shot) using all real card scans
 *     (front, back, competing/earlier extraImages, macro artwork crops,
 *     split-screen comparisons, price flash, CTA plate)
 *   - Kinetic 2-3 word synced ASS captions from edge-tts timestamps
 *   - Subtle dark ambient bed + soft shutter-click SFX on every visual cut
 *
 * Usage:
 *   node socials/scripts/render-short.mjs socials/queue/YYYY-MM-DD_<cardId>
 */

import { shortIntro } from './short-intro.mjs'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const SOCIALS_DIR = path.join(ROOT, 'socials')
const config = JSON.parse(fs.readFileSync(path.join(SOCIALS_DIR, 'config.json'), 'utf8'))
const allCards = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/data/cards.json'), 'utf8'))

const CHROME = config.chromePath || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const EDGE_TTS = path.join(SOCIALS_DIR, '.venv/bin/edge-tts')
const VOICE = config.platforms?.youtubeShorts?.voice || 'en-US-AndrewNeural'
const VOICE_RATE = config.platforms?.youtubeShorts?.voiceRate || '+14%'

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function imageToDataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'
  return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`
}

function buildTightScript(copy, brief) {
  // Strip bracketed stage directions like [0-4s HOOK] and collapse to clean narration
  const raw = String(copy.youtubeShorts?.script || '')
    .split('\n')
    .map((l) => l.replace(/^\[[^\]]+\]\s*/, '').trim())
    .filter(Boolean)
    .join(' ')

  if (raw && raw.split(/\s+/).length <= 75) return raw

  // Build a punchy 55-65 word script automatically if the draft is too long
  const { card } = brief
  const parts = [shortIntro(card), brief.hook].filter(Boolean)
  if (card.mention?.text) {
    const firstSentence = card.mention.text.split(/(?<=\.)\s+/)[0]
    if (firstSentence) parts.push(firstSentence)
  } else if (brief.funFacts?.[0]) {
    parts.push(brief.funFacts[0])
  }
  if (card.rawPriceUsd && card.rawPriceUsd !== '—') {
    parts.push(`Raw copies sell from ${card.rawPriceUsd.replace('–', 'to')}.`)
  }
  parts.push('Learn about more rookies at FictionalRookieCards.com')
  return parts.join(' ')
}

function parseSrtTime(ts) {
  const m = ts.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/)
  if (!m) return 0
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000
}

function formatAssTime(sec) {
  const s = Math.max(0, sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const whole = Math.floor(s % 60)
  const cs = Math.floor((s - Math.floor(s)) * 100)
  return `${h}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

function parseSrtSentences(srtText) {
  const blocks = srtText.trim().split(/\r?\n\r?\n/)
  const out = []
  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (lines.length < 3) continue
    const timeMatch = lines[1].match(/^(.+?)\s*-->\s*(.+?)$/)
    if (!timeMatch) continue
    const start = parseSrtTime(timeMatch[1])
    const end = parseSrtTime(timeMatch[2])
    const text = lines
      .slice(2)
      .join(' ')
      .replace(/\s+/g, ' ')
      .replace(/fictional rookie cards dot com/gi, 'FictionalRookieCards.com')
      .trim()
    if (text) out.push({ start, end, text })
  }
  return out
}

function computeShotDurations(sentences, shotCount, totalDur) {
  // Align visual cuts directly to spoken sentence boundaries so each beat lands on time
  if (!sentences || sentences.length < 2) {
    return Array.from({ length: shotCount }, () => totalDur / shotCount)
  }
  // Build candidate cut points from sentence boundaries + midpoints of long sentences (>3.5s)
  const cuts = [0]
  for (let i = 0; i < sentences.length; i++) {
    const s = sentences[i]
    const span = s.end - s.start
    if (span > 3.6) {
      cuts.push(s.start + span * 0.5)
    }
    if (i < sentences.length - 1) {
      cuts.push(sentences[i + 1].start)
    }
  }
  cuts.push(totalDur)

  // Deduplicate cuts closer than 1.2s
  const clean = [0]
  for (const c of cuts.slice(1, -1)) {
    if (c - clean[clean.length - 1] >= 1.2 && totalDur - c >= 1.2) {
      clean.push(c)
    }
  }
  clean.push(totalDur)

  // Adjust cut count to match shotCount cleanly
  while (clean.length - 1 < shotCount) {
    // Split the longest interval in half
    let maxIdx = 0
    let maxSpan = 0
    for (let i = 0; i < clean.length - 1; i++) {
      const sp = clean[i + 1] - clean[i]
      if (sp > maxSpan) {
        maxSpan = sp
        maxIdx = i
      }
    }
    clean.splice(maxIdx + 1, 0, clean[maxIdx] + maxSpan / 2)
  }
  while (clean.length - 1 > shotCount) {
    // Merge the shortest adjacent interval
    let minIdx = 1
    let minSpan = Infinity
    for (let i = 1; i < clean.length - 1; i++) {
      const sp = clean[i + 1] - clean[i - 1]
      if (sp < minSpan) {
        minSpan = sp
        minIdx = i
      }
    }
    clean.splice(minIdx, 1)
  }

  const durs = []
  for (let i = 0; i < clean.length - 1; i++) {
    durs.push(Math.max(1.0, clean[i + 1] - clean[i]))
  }
  return durs
}

function parseSrtToShortCues(srtText, maxWords = 3) {
  const blocks = srtText.trim().split(/\r?\n\r?\n/)
  const out = []
  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (lines.length < 3) continue
    const timeMatch = lines[1].match(/^(.+?)\s*-->\s*(.+?)$/)
    if (!timeMatch) continue
    const start = parseSrtTime(timeMatch[1])
    const end = parseSrtTime(timeMatch[2])
    const text = lines
      .slice(2)
      .join(' ')
      .replace(/\s+/g, ' ')
      .replace(/fictional rookie cards dot com/gi, 'FictionalRookieCards.com')
      .trim()
    const words = text.split(' ').filter(Boolean)
    if (words.length === 0) continue

    // Split sentence cues into crisp 2-3 word chunks proportioned by char length
    const chunks = []
    if (text === 'Learn about more rookies at FictionalRookieCards.com') {
      chunks.push('Learn about more', 'rookies at', 'FictionalRookieCards.com')
    } else for (let i = 0; i < words.length; i += maxWords) {
      chunks.push(words.slice(i, i + maxWords).join(' '))
    }
    const totalChars = chunks.reduce((acc, c) => acc + c.length, 0) || 1
    let cursor = start
    const span = Math.max(0.2, end - start)
    for (let i = 0; i < chunks.length; i++) {
      const frac = chunks[i].length / totalChars
      const next = i === chunks.length - 1 ? end : cursor + span * frac
      out.push({ start: cursor, end: next, text: chunks[i] })
      cursor = next
    }
  }
  return out
}

function buildAssFile(cues, outPath) {
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,74,&H00FFFFFF,&H000DF7B7,&H00101010,&HC0101010,1,0,0,0,100,100,0,0,3,12,0,2,70,70,320,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`
  const events = cues.map((c) => {
    const safe = c.text
      .replace(/\\/g, '')
      .replace(/\{/g, '(')
      .replace(/\}/g, ')')
      .toUpperCase()
    // Highlight the last word of each 2-3 word chunk in Collector Crypt amber (#F7B70D -> BGR &H000DB7F7&)
    const parts = safe.split(' ')
    let styled = safe
    if (parts.length > 1) {
      const last = parts.pop()
      styled = `${parts.join(' ')} {\\c&H000DB7F7&}${last}{\\c&H00FFFFFF&}`
    }
    return `Dialogue: 0,${formatAssTime(c.start)},${formatAssTime(c.end)},Default,,0,0,0,,${styled}`
  })
  fs.writeFileSync(outPath, header + events.join('\n') + '\n', 'utf8')
}

function toSpeechText(text) {
  return String(text || '')
    .replace(/fictionalrookiecards\.com/gi, 'Fictional Rookie Cards dot com')
}

function synthesizeNarration(text, mp3Path, srtPath, options) {
  const spoken = toSpeechText(text)
  if (fs.existsSync(EDGE_TTS)) {
    execFileSync(
      EDGE_TTS,
      [
        '--voice', options.voice || VOICE,
        `--rate=${options.voiceRate || VOICE_RATE}`,
        '--text', spoken,
        '--write-media', mp3Path,
        '--write-subtitles', srtPath,
      ],
      { stdio: 'pipe' }
    )
    return
  }
  const aiffPath = mp3Path.replace(/\.mp3$/, '.aiff')
  execFileSync('say', ['-v', 'Daniel', '-r', '210', '-o', aiffPath, spoken], { stdio: 'pipe' })
  execFileSync('ffmpeg', ['-y', '-i', aiffPath, '-c:a', 'libmp3lame', '-b:a', '128k', mp3Path], { stdio: 'pipe' })
  fs.rmSync(aiffPath, { force: true })
  fs.writeFileSync(srtPath, '', 'utf8')
}

function getDuration(mediaPath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', mediaPath],
    { encoding: 'utf8' }
  ).trim()
  return Math.max(4, parseFloat(out) || 20)
}

const fontRoot = new URL('../fonts/', import.meta.url).href
function baseCss() {
  return `
    @font-face { font-family: 'Inter'; src: url('${fontRoot}Inter.ttf'); font-weight: 100 900; }
    @font-face { font-family: 'Instrument Serif'; src: url('${fontRoot}InstrumentSerif-Regular.ttf'); }
    @font-face { font-family: 'Space Mono'; src: url('${fontRoot}SpaceMono-Bold.ttf'); font-weight: 700; }
    :root {
      --bg-page: #101010;
      --bg-surface: #16161a;
      --border: rgba(117, 117, 117, 0.35);
      --border-strong: #44444b;
      --ink: #ffffff;
      --ink-soft: #b4b4bd;
      --accent: #f7b70d;
      --accent-soft: rgba(247, 183, 13, 0.14);
      --value: #2ef098;
      --brand-ramp: linear-gradient(90deg, #0d57fb 0%, #0b82f9 18%, #49bbf4 34%, #f3f5e8 48%, #f3c309 64%, #f7b70d 74%, #ec7808 88%, #d4090b 100%);
      --display: 'Instrument Serif', Georgia, serif;
      --sans: 'Inter', -apple-system, sans-serif;
      --mono: 'Space Mono', ui-monospace, Menlo, monospace;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1080px; height: 1920px; overflow: hidden;
      background: var(--bg-page); color: var(--ink); font-family: var(--sans);
      -webkit-font-smoothing: antialiased;
    }
    .frame {
      width: 100%; height: 100%; display: flex; flex-direction: column;
      padding: 130px 60px 440px; position: relative; background: var(--bg-page);
    }
    .brand-rule { position: absolute; top: 0; left: 0; right: 0; height: 6px; background: var(--brand-ramp); }
    .topbar {
      display: flex; justify-content: space-between; align-items: center;
      padding-bottom: 18px; border-bottom: 1px solid var(--border); margin-bottom: 32px;
    }
    .mono { font-family: var(--mono); text-transform: uppercase; letter-spacing: 0.08em; font-variant-numeric: tabular-nums; }
    .brand-mark { font-size: 18px; font-weight: 700; }
    .kicker { font-size: 18px; color: var(--accent); font-weight: 700; }
    .display { font-family: var(--display); font-weight: 400; letter-spacing: -0.02em; line-height: 1.02; }
    .mount {
      background: var(--bg-surface); border: 1px solid var(--border); border-radius: 10px;
      display: flex; align-items: center; justify-content: center; padding: 26px; overflow: hidden; flex: 1; min-height: 0;
    }
    .mount img { max-width: 100%; max-height: 100%; object-fit: contain; box-shadow: 0 24px 60px rgba(0,0,0,0.65); }
    .macro-frame {
      width: 100%; height: 100%; position: relative; overflow: hidden; background: #0a0a0c;
    }
    .macro-frame img {
      width: 100%; height: 100%; object-fit: cover; filter: contrast(1.06) saturate(1.05);
    }
    .macro-vignette {
      position: absolute; inset: 0;
      background: linear-gradient(180deg, rgba(16,16,16,0.78) 0%, rgba(16,16,16,0.12) 28%, rgba(16,16,16,0.15) 62%, rgba(16,16,16,0.92) 100%);
    }
    .macro-hud {
      position: absolute; top: 130px; left: 60px; right: 60px;
      display: flex; justify-content: space-between; align-items: center;
      padding-bottom: 16px; border-bottom: 1px solid rgba(255,255,255,0.22);
    }
    .hud-pill {
      padding: 10px 18px; border-radius: 999px; background: rgba(16,16,16,0.82);
      border: 1px solid var(--accent); color: var(--accent); font-size: 16px;
    }
    .value-mint { color: var(--value); font-family: var(--mono); text-transform: uppercase; letter-spacing: 0.04em; font-variant-numeric: tabular-nums; }
  `
}

function buildShots(brief, mainUri, extraUris) {
  const { card } = brief
  const yearLabel = card.estimatedYear ? `C. ${card.year}` : String(card.year)
  const priceText = card.rawPriceUsd && card.rawPriceUsd !== '—' ? card.rawPriceUsd : 'UNPRICED'

  const shots = []

  // Shot 1: Bold Hero + Hook Badge + Card
  const hookBadge = card.noteKind === 'open'
    ? 'STILL UNRESOLVED'
    : (card.rawPriceUsd && card.rawPriceUsd !== '—' ? `FIRST CARD · ${yearLabel}` : `CATALOGUE · ${yearLabel}`)
  shots.push({
    motion: 'zoomIn',
    html: `<!doctype html><html><head><meta charset="utf-8"><style>
      ${baseCss()}
      .badge {
        display: inline-block; align-self: flex-start; padding: 10px 20px;
        border: 1px solid var(--accent); background: var(--accent-soft);
        border-radius: 999px; font-size: 16px; color: var(--accent); font-weight: 700;
        margin-bottom: 18px;
      }
      .h1 { font-size: ${String(card.character).length > 18 ? 84 : 108}px; margin-bottom: 22px; }
    </style></head><body><div class="frame">
      <div class="brand-rule"></div>
      <div class="topbar"><span class="mono brand-mark">FICTIONAL ROOKIE CARDS</span><span class="mono kicker">${esc(yearLabel)}</span></div>
      <div class="mono badge">${esc(hookBadge)}</div>
      <h1 class="display h1">${esc(card.character)}</h1>
      <div class="mount"><img src="${mainUri}" /></div>
    </div></body></html>`,
  })

  // Shot 2: Full-bleed macro crop on card artwork (center)
  shots.push({
    motion: 'panRight',
    html: `<!doctype html><html><head><meta charset="utf-8"><style>
      ${baseCss()}
      .macro-frame img { object-position: 50% 42%; transform: scale(1.25); }
    </style></head><body><div class="macro-frame">
      <img src="${mainUri}" />
      <div class="macro-vignette"></div>
      <div class="brand-rule"></div>
      <div class="macro-hud">
        <span class="mono brand-mark">ARTWORK DETAIL</span>
        <span class="mono hud-pill">${esc(card.franchise)} · ${esc(yearLabel)}</span>
      </div>
    </div></body></html>`,
  })

  // Shot 3: Card header / PSA label / top detail crop
  shots.push({
    motion: 'zoomOut',
    html: `<!doctype html><html><head><meta charset="utf-8"><style>
      ${baseCss()}
      .macro-frame img { object-position: 50% 12%; transform: scale(1.18); }
    </style></head><body><div class="macro-frame">
      <img src="${mainUri}" />
      <div class="macro-vignette"></div>
      <div class="brand-rule"></div>
      <div class="macro-hud">
        <span class="mono brand-mark">CONFIRMED ISSUE</span>
        <span class="mono hud-pill">${esc(yearLabel)}</span>
      </div>
    </div></body></html>`,
  })

  // Shot 4: Back of card (if extraImages[0] exists) OR Set Name Card
  if (extraUris[0]) {
    shots.push({
      motion: 'zoomIn',
      html: `<!doctype html><html><head><meta charset="utf-8"><style>
        ${baseCss()}
        .sub { font-size: 28px; color: var(--ink-soft); margin-bottom: 22px; }
      </style></head><body><div class="frame">
        <div class="brand-rule"></div>
        <div class="topbar"><span class="mono brand-mark">REVERSE SIDE</span><span class="mono kicker">${esc(yearLabel)}</span></div>
        <p class="sub">${esc(extraUris[0].caption || 'Back of the card.')}</p>
        <div class="mount"><img src="${extraUris[0].uri}" /></div>
      </div></body></html>`,
    })
  } else {
    shots.push({
      motion: 'zoomIn',
      html: `<!doctype html><html><head><meta charset="utf-8"><style>
        ${baseCss()}
        .center { flex: 1; display: flex; flex-direction: column; justify-content: center; }
        .yr { font-size: 160px; color: var(--accent); margin-bottom: 24px; }
        .set { font-size: 46px; line-height: 1.3; color: var(--ink); }
      </style></head><body><div class="frame">
        <div class="brand-rule"></div>
        <div class="topbar"><span class="mono brand-mark">CATALOGUED SET</span><span class="mono kicker">VERIFIED</span></div>
        <div class="center">
          <div class="display yr">${esc(yearLabel)}</div>
          <div class="set">${esc(card.setInfo)}</div>
        </div>
      </div></body></html>`,
    })
  }

  // Shot 5: Split-screen comparison if a competing/earlier card exists (extraImages[1])
  if (extraUris[1]) {
    shots.push({
      motion: 'zoomIn',
      html: `<!doctype html><html><head><meta charset="utf-8"><style>
        ${baseCss()}
        .vs { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; flex: 1; min-height: 0; }
        .col { display: flex; flex-direction: column; min-height: 0; }
        .tag { font-size: 16px; margin-bottom: 12px; color: var(--accent); }
        .tag.mint { color: var(--value); }
        .cap { font-size: 22px; color: var(--ink-soft); margin-top: 16px; line-height: 1.35; }
      </style></head><body><div class="frame">
        <div class="brand-rule"></div>
        <div class="topbar"><span class="mono brand-mark">THE DEBATE</span><span class="mono kicker">VS</span></div>
        <div class="vs">
          <div class="col">
            <div class="mono tag">EARLIER CONTENDER</div>
            <div class="mount"><img src="${extraUris[1].uri}" /></div>
          </div>
          <div class="col">
            <div class="mono tag mint">RULED ROOKIE (${esc(yearLabel)})</div>
            <div class="mount"><img src="${mainUri}" /></div>
          </div>
        </div>
        <p class="cap">${esc(extraUris[1].caption || '')}</p>
      </div></body></html>`,
    })
  }

  // Shot 6: Extra image 2 (e.g. menko back) or lower macro detail
  if (extraUris[2]) {
    shots.push({
      motion: 'zoomOut',
      html: `<!doctype html><html><head><meta charset="utf-8"><style>
        ${baseCss()}
        .sub { font-size: 26px; color: var(--ink-soft); margin-bottom: 20px; }
      </style></head><body><div class="frame">
        <div class="brand-rule"></div>
        <div class="topbar"><span class="mono brand-mark">ARCHIVAL EVIDENCE</span><span class="mono kicker">DETAIL</span></div>
        <p class="sub">${esc(extraUris[2].caption || '')}</p>
        <div class="mount"><img src="${extraUris[2].uri}" /></div>
      </div></body></html>`,
    })
  } else {
    shots.push({
      motion: 'panLeft',
      html: `<!doctype html><html><head><meta charset="utf-8"><style>
        ${baseCss()}
        .macro-frame img { object-position: 50% 78%; transform: scale(1.22); }
      </style></head><body><div class="macro-frame">
        <img src="${mainUri}" />
        <div class="macro-vignette"></div>
        <div class="brand-rule"></div>
        <div class="macro-hud">
          <span class="mono brand-mark">CARD DETAIL</span>
          <span class="mono hud-pill">${esc(card.character)}</span>
        </div>
      </div></body></html>`,
    })
  }

  // Shot 7: Set plaque + full card
  shots.push({
    motion: 'zoomOut',
    html: `<!doctype html><html><head><meta charset="utf-8"><style>
      ${baseCss()}
      .set { font-size: 34px; line-height: 1.35; color: var(--ink); margin-bottom: 24px; font-weight: 500; }
    </style></head><body><div class="frame">
      <div class="brand-rule"></div>
      <div class="topbar"><span class="mono brand-mark">EARLIEST CONFIRMED ISSUE</span><span class="mono kicker">${esc(yearLabel)}</span></div>
      <div class="set">${esc(card.setInfo)}</div>
      <div class="mount"><img src="${mainUri}" /></div>
    </div></body></html>`,
  })

  // Shot 8: Big Market Price / Open Question flash
  const isOpen = card.noteKind === 'open'
  shots.push({
    motion: 'zoomIn',
    html: `<!doctype html><html><head><meta charset="utf-8"><style>
      ${baseCss()}
      .center { flex: 1; display: flex; flex-direction: column; justify-content: center; }
      .lbl { font-size: 22px; color: var(--accent); margin-bottom: 18px; }
      .big { font-size: 112px; line-height: 1.05; margin-bottom: 24px; }
      .sub { font-size: 32px; color: var(--ink-soft); line-height: 1.45; }
    </style></head><body><div class="frame">
      <div class="brand-rule"></div>
      <div class="topbar"><span class="mono brand-mark">${isOpen ? 'STILL UNRESOLVED' : 'MARKET VALUE'}</span><span class="mono kicker">${esc(card.character)}</span></div>
      <div class="center">
        <div class="mono lbl">${isOpen ? 'OPEN CATALOGUE QUESTION' : (card.rawSales ? `RAW SALES (${card.rawSales} RECORDED)` : 'RECORDED MARKET')}</div>
        <div class="${isOpen ? 'display' : 'value-mint'} big">${esc(isOpen ? 'Date disputed' : priceText)}</div>
        <div class="sub">${esc(brief.funFacts?.[0] || brief.estimatedValue || '')}</div>
      </div>
    </div></body></html>`,
  })

  // Shot 9: Fast CTA end card
  shots.push({
    motion: 'zoomIn',
    html: `<!doctype html><html><head><meta charset="utf-8"><style>
      ${baseCss()}
      .center { flex: 1; display: flex; flex-direction: column; justify-content: center; }
      .h1 { font-size: 102px; line-height: 1.04; margin-bottom: 34px; }
      .pill {
        display: inline-block; align-self: flex-start; padding: 24px 36px;
        border: 2px solid var(--accent); background: var(--accent-soft);
        border-radius: 999px; font-size: 24px; color: var(--accent); font-weight: 700;
      }
    </style></head><body><div class="frame">
      <div class="brand-rule"></div>
      <div class="topbar"><span class="mono brand-mark">FICTIONAL ROOKIE CARDS</span><span class="mono kicker">FOUR TESTS</span></div>
      <div class="center">
        <h1 class="display h1">Learn about more rookies at</h1>
        <div class="mono pill">FictionalRookieCards.com</div>
      </div>
    </div></body></html>`,
  })

  return shots
}

function renderHtmlToPng(html, outPath) {
  const tmpHtml = path.join(os.tmpdir(), `frc-shot-${Date.now()}-${Math.random().toString(36).slice(2)}.html`)
  fs.writeFileSync(tmpHtml, html, 'utf8')
  try {
    execFileSync(
      CHROME,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--window-size=1080,1920',
        '--virtual-time-budget=4000',
        `--screenshot=${outPath}`,
        `file://${tmpHtml}`,
      ],
      { stdio: 'pipe' }
    )
  } finally {
    fs.rmSync(tmpHtml, { force: true })
  }
}

function motionFilter(motion, frames) {
  if (motion === "still") return "scale=1080:1920,fps=30,format=yuv420p"
  const f = Math.max(1, frames)
  if (motion === 'zoomOut') {
    return `scale=1080:1920,zoompan=z='max(1.0,1.07-0.07*on/${f})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${f}:s=1080x1920:fps=30,format=yuv420p`
  }
  if (motion === 'panRight') {
    return `scale=1200:2134,zoompan=z='1.06':x='(iw-iw/zoom)*on/${f}':y='ih/2-(ih/zoom/2)':d=${f}:s=1080x1920:fps=30,format=yuv420p`
  }
  if (motion === 'panLeft') {
    return `scale=1200:2134,zoompan=z='1.06':x='(iw-iw/zoom)*(1-on/${f})':y='ih/2-(ih/zoom/2)':d=${f}:s=1080x1920:fps=30,format=yuv420p`
  }
  return `scale=1080:1920,zoompan=z='1.0+0.07*on/${f}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${f}:s=1080x1920:fps=30,format=yuv420p`
}

function main() {
  const bundleArg = process.argv[2]
  if (!bundleArg) {
    console.error('Usage: node socials/scripts/render-short.mjs <bundleDir>')
    process.exit(1)
  }
  const bundleDir = path.resolve(bundleArg)
  const brief = JSON.parse(fs.readFileSync(path.join(bundleDir, 'brief.json'), 'utf8'))
  const copy = JSON.parse(fs.readFileSync(path.join(bundleDir, 'copy.json'), 'utf8'))

  // Pull extraImages from brief.json or fall back to live cards.json
  const liveCard = allCards.find((c) => c.id === brief.card.id)
  const rawExtras = brief.card.extraImages?.length
    ? brief.card.extraImages
    : (liveCard?.extraImages || []).map((ex) => ({
        file: ex.file,
        caption: ex.caption || '',
        path: path.join(ROOT, 'apps/web/public/cards', ex.file),
      }))

  const mainUri = imageToDataUri(brief.card.imagePath)
  const extraUris = rawExtras
    .filter((ex) => ex.path && fs.existsSync(ex.path))
    .slice(0, 3)
    .map((ex) => ({ caption: ex.caption, uri: imageToDataUri(ex.path) }))

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'frc-short-'))
  try {
    // 1. Synthesize brisk continuous narration + SRT timestamps
    const scriptText = buildTightScript(copy, brief)
    const rawVoice = path.join(workDir, 'voice-raw.mp3')
    const srtPath = path.join(workDir, 'voice.srt')
    const assPath = path.join(workDir, 'captions.ass')

    const pyBin = path.join(SOCIALS_DIR, '.venv/bin/python3')
    const karaokeScript = path.join(__dirname, 'karaoke.py')
    const { karaoke = true, captionPhrases, voice, voiceRate } = copy.youtubeShorts
    let timedSentences
    if (karaoke) {
      timedSentences = JSON.parse(execFileSync(pyBin, [karaokeScript, workDir, 'voice'], {
        input: JSON.stringify([toSpeechText(scriptText), voice || VOICE, voiceRate || VOICE_RATE, captionPhrases]),
        encoding: 'utf8'
      }))
    } else {
      synthesizeNarration(scriptText, rawVoice, srtPath, copy.youtubeShorts)
    }
    const voiceDur = getDuration(rawVoice)
    const totalDur = voiceDur + 0.6

    const srtContent = fs.existsSync(srtPath) ? fs.readFileSync(srtPath, 'utf8') : ''
    const sentences = timedSentences ?? parseSrtSentences(srtContent)
    const cues = karaoke ? JSON.parse(fs.readFileSync(path.join(workDir, "words.json"))) : parseSrtToShortCues(srtContent, 3)
    if (!karaoke) buildAssFile(cues, assPath)

    // 2. Render 8-9 distinct vertical visual shots synced to spoken sentence boundaries
    const custom = copy.youtubeShorts.shots
    const shots = custom || buildShots(brief, mainUri, extraUris)
    const starts = custom?.map(({sentence, fraction = 0}, i) => {
      const cue = sentences[sentence]
      if (!cue) throw new Error('Missing narration cue for shot ' + i)
      return i ? cue.start + fraction * (cue.end - cue.start) : 0
    })
    const shotDurs = starts
      ? starts.map((start, i) => (starts[i + 1] ?? totalDur) - start)
      : computeShotDurations(sentences, shots.length, totalDur)
    const segPaths = []
    const cutTimesMs = []
    let elapsedMs = 0

    for (let i = 0; i < shots.length; i++) {
      const pngPath = path.join(workDir, `shot-${i}.png`)
      const segPath = path.join(workDir, `seg-${i}.mp4`)
      const thisDur = shotDurs[i]
      const thisFrames = Math.ceil(thisDur * 30)
      if (custom) fs.copyFileSync(path.join(bundleDir, shots[i].file), pngPath)
      else renderHtmlToPng(shots[i].html, pngPath)

      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-loop', '1',
          '-i', pngPath,
          '-vf', motionFilter(shots[i].motion, thisFrames),
          '-t', thisDur.toFixed(3),
          '-r', '30',
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-crf', '20',
          '-pix_fmt', 'yuv420p',
          segPath,
        ],
        { stdio: 'pipe' }
      )
      segPaths.push(segPath)
      if (i > 0) cutTimesMs.push(elapsedMs)
      elapsedMs += Math.round(thisDur * 1000)
    }

    // 3. Concatenate visual track
    const concatList = path.join(workDir, 'concat.txt')
    fs.writeFileSync(concatList, segPaths.map((p) => `file '${p}'`).join('\n') + '\n')
    const silentVideo = path.join(workDir, 'video-raw.mp4')
    execFileSync(
      'ffmpeg',
      ['-y', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', silentVideo],
      { stdio: 'pipe' }
    )

    // 4. Build subtle dark ambient bed + soft shutter clicks at every cut + loud voiceover
    const clickPath = path.join(workDir, 'click.wav')
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-f', 'lavfi',
        '-i', 'anoisesrc=d=0.045:c=pink:r=44100',
        '-af', 'highpass=f=1200,lowpass=f=4500,afade=t=in:st=0:d=0.004,afade=t=out:st=0.012:d=0.033,volume=0.22',
        clickPath,
      ],
      { stdio: 'pipe' }
    )

    const audioInputs = ['-i', rawVoice, '-f', 'lavfi', '-i', `anoisesrc=d=${totalDur.toFixed(2)}:c=brown:r=44100`]
    const filterParts = [
      `[0:a]aformat=sample_rates=44100:channel_layouts=stereo,loudnorm=I=-15:TP=-1.5:LRA=9,apad=pad_dur=0.6[v0]`,
      `[1:a]aformat=sample_rates=44100:channel_layouts=stereo,lowpass=f=240,volume=0.08,afade=t=in:st=0:d=0.4,afade=t=out:st=${Math.max(0, totalDur - 0.6).toFixed(2)}:d=0.6[bed]`,
    ]
    const mixLabels = ['[v0]', '[bed]']
    cutTimesMs.forEach((ms, idx) => {
      audioInputs.push('-i', clickPath)
      const inIdx = idx + 2
      filterParts.push(`[${inIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${ms}|${ms}[c${idx}]`)
      mixLabels.push(`[c${idx}]`)
    })
    filterParts.push(`${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:normalize=0[aout]`)

    const mixAudio = path.join(workDir, 'audio-mix.m4a')
    execFileSync(
      'ffmpeg',
      [
        '-y',
        ...audioInputs,
        '-filter_complex', filterParts.join(';'),
        '-map', '[aout]',
        '-t', totalDur.toFixed(2),
        '-c:a', 'aac',
        '-b:a', '128k',
        mixAudio,
      ],
      { stdio: 'pipe' }
    )

    // 5. Render crisp transparent caption PNGs + animated Collector Crypt top progress bar
    const outMp4 = path.join(bundleDir, 'short.mp4')
    const cuesJsonPath = path.join(workDir, 'cues.json')
    fs.writeFileSync(cuesJsonPath, JSON.stringify(cues, null, 2))

    const capScript = path.join(__dirname, 'render-captions.py')
    if (karaoke) {
      execFileSync(pyBin, [karaokeScript, workDir, 'render', String(totalDur)])
    } else execFileSync(pyBin, [capScript, cuesJsonPath, workDir], { stdio: 'pipe' })

    // Generate 1080x10 Collector Crypt blue-to-red progress bar PNG via Pillow
    const barPng = path.join(workDir, 'progress-bar.png')
    execFileSync(
      pyBin,
      [
        '-c',
        `from PIL import Image; img = Image.new("RGBA", (1080, 10)); stops = [(13,87,251),(11,130,249),(73,187,244),(243,245,232),(243,195,9),(247,183,13),(236,120,8),(212,9,11)]
for x in range(1080):
    t = x / 1079 * (len(stops) - 1); i = min(int(t), len(stops) - 2); f = t - i
    c = tuple(int(stops[i][k] + (stops[i+1][k] - stops[i][k]) * f) for k in range(3)) + (255,)
    for y in range(10): img.putpixel((x, y), c)
img.save("${barPng}")`,
      ],
      { stdio: 'pipe' }
    )

    const overlayInputs = ['-i', silentVideo, '-i', mixAudio, '-i', barPng]
    const chain = [
      `[0:v][2:v]overlay=x='-w+w*t/${totalDur.toFixed(3)}':y=0[vbar]`,
    ]
    let prev = '[vbar]'
    if (karaoke) {
      overlayInputs.push('-framerate', '30', '-i', path.join(workDir, 'fill-%04d.png'))
      chain.push('[vbar][3:v]overlay=0:1440[vout]')
    } else cues.forEach((c, idx) => {
      const capPng = path.join(workDir, `cap-${idx}.png`)
      overlayInputs.push('-i', capPng)
      const inIdx = idx + 3
      const next = idx === cues.length - 1 ? '[vout]' : `[v${idx}]`
      chain.push(
        `${prev}[${inIdx}:v]overlay=0:1440:enable='between(t,${c.start.toFixed(3)},${c.end.toFixed(3)})'${next}`
      )
      prev = next
    })
    // Keep the handles visible for the sign-off only, without changing narration.
    const handles = path.join(workDir, 'social-handles.png')
    execFileSync(pyBin, [path.join(__dirname, 'social-handles.py'), handles,
      config.platforms.x.handle, config.platforms.instagram.handle])
    const handleIndex = karaoke ? 4 : cues.length + 3
    overlayInputs.push('-i', handles)
    const lastShot = totalDur - shotDurs.at(-1)
    const closing = sentences.at(-1)
    const showAt = closing && /fictionalrookiecards\.com/i.test(closing.text)
      ? Math.max(lastShot, closing.start) : lastShot
    const captioned = cues.length ? '[vout]' : '[vbar]'
    chain.push(`${captioned}[${handleIndex}:v]overlay=0:1270:enable='gte(t,${showAt.toFixed(3)})'[final]`)
    const finalMap = '[final]'
    execFileSync(
      'ffmpeg',
      [
        '-y',
        ...overlayInputs,
        '-filter_complex', chain.join(';'),
        '-map', finalMap,
        '-map', '1:a:0',
        '-t', totalDur.toFixed(2),
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '20',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'copy',
        '-movflags', '+faststart',
        outMp4,
      ],
      { stdio: 'pipe' }
    )

    console.log(
      JSON.stringify(
        {
          bundleDir,
          output: outMp4,
          shots: shots.length,
          shotDurations: shotDurs.map((d) => Number(d.toFixed(2))),
          durationSeconds: Number(totalDur.toFixed(2)),
          captionCues: cues.length,
          sizeBytes: fs.statSync(outMp4).size,
        },
        null,
        2
      )
    )
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true })
  }
}

main()
