import './app.css'
/* The apps carry their fonts, so text looks right offline. The website gets
   the same families from Google Fonts, in index.html. */
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-ext-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource/instrument-serif/latin-ext-400-italic.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-ext-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-ext-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-ext-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/inter/latin-ext-700.css'
import '@fontsource/space-mono/latin-400.css'
import '@fontsource/space-mono/latin-ext-400.css'
import '@fontsource/space-mono/latin-700.css'
import '@fontsource/space-mono/latin-ext-700.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-ext-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-ext-700.css'
import '@fontsource/geist/latin-400.css'
import '@fontsource/geist/latin-ext-400.css'
import '@fontsource/geist/latin-500.css'
import '@fontsource/geist/latin-ext-500.css'
import '@fontsource/geist/latin-600.css'
import '@fontsource/geist/latin-ext-600.css'
import '@fontsource/geist-mono/latin-400.css'
import '@fontsource/geist-mono/latin-ext-400.css'
import '@fontsource/geist-mono/latin-500.css'
import '@fontsource/geist-mono/latin-ext-500.css'

/* Offline, a picture that cannot load leaves its empty frame rather than the
   web view's broken-image icon. Load and error events do not bubble, so both
   are caught on the way down. A retry that works shows the picture again. */
const setFailed = (failed: boolean) => (e: Event) => {
  if (e.target instanceof HTMLImageElement) e.target.style.visibility = failed ? 'hidden' : ''
}
document.addEventListener('error', setFailed(true), true)
document.addEventListener('load', setFailed(false), true)
