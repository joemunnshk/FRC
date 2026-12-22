// Draws both apps' icons and launch screens from the website's eye mark.
// Run by hand when the mark changes: node scripts/icons.mjs
import sharp from 'sharp'

const EYE = 'M38 74 Q100 16 162 74 Q100 132 38 74 Z M129 74 A29 29 0 1 1 71 74 A29 29 0 1 1 129 74 Z'
const PAPER = '#faf9f6'
const INK = '#141413'

/** The eye centred on a square. `width` is its share of the square's side. */
function mark({ size, width, ink, paper, round = false }) {
  const k = (size * width) / 124
  const back = !paper ? '' : round ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${paper}"/>` : `<rect width="${size}" height="${size}" fill="${paper}"/>`
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${back}<path transform="translate(${size / 2 - 100 * k} ${size / 2 - 74 * k}) scale(${k})" fill="${ink}" fill-rule="evenodd" d="${EYE}"/></svg>`))
}

const ios = 'ios/App/App/Assets.xcassets'
// Apple refuses an icon with transparency.
await mark({ size: 1024, width: 0.76, ink: INK, paper: PAPER }).removeAlpha().png().toFile(`${ios}/AppIcon.appiconset/AppIcon-512@2x.png`)
for (const end of ['', '-1', '-2']) {
  await mark({ size: 2732, width: 0.16, ink: PAPER, paper: '#101010' }).removeAlpha().png({ palette: true }).toFile(`${ios}/Splash.imageset/splash-2732x2732${end}.png`)
}

const res = 'android/app/src/main/res'
for (const [name, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  await mark({ size: 48 * k, width: 0.76, ink: INK, paper: PAPER }).png().toFile(`${res}/mipmap-${name}/ic_launcher.png`)
  await mark({ size: 48 * k, width: 0.76, ink: INK, paper: PAPER, round: true }).png().toFile(`${res}/mipmap-${name}/ic_launcher_round.png`)
  // Android cuts its own shape from a 108 unit square and only promises the middle 66.
  await mark({ size: 108 * k, width: 0.54, ink: INK }).png().toFile(`${res}/mipmap-${name}/ic_launcher_foreground.png`)
}
await mark({ size: 1152, width: 0.46, ink: PAPER }).png({ palette: true }).toFile(`${res}/drawable/splash_mark.png`)
await mark({ size: 512, width: 0.76, ink: INK, paper: PAPER }).png().toFile('store/play-icon-512.png')
