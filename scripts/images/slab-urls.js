// Collects the grader's own full-size slab photos for a list of certs.
//
// psacard.com and cgccards.com sit behind Cloudflare's bot check, so a
// script cannot read their cert pages, but a normal browser can. Open ONE
// cert page in Chrome (https://www.psacard.com/cert/<any>/psa, or
// https://www.cgccards.com/certlookup/<any>/), let it load, then run this in
// that tab's console (or through Claude in Chrome) with CERTS filled in.
// It fetches each cert page from inside the tab and prints one line per cert:
//
//   <grader> <cert> <front-url> <back-url>
//
// Paste the output into a file and give it to slab-photos.sh. The photos
// themselves are on PSA's CloudFront and CGC's S3, which are not behind the
// check, so the download step needs no browser.
//
// On CGC, fetching other cert pages from inside the tab is challenged, but
// opening each cert page normally is not: leave CERTS empty and the snippet
// reads the page that is open, so run it once per cert page.
//
// Go slowly. Cloudflare challenges after about 15 quick requests; this waits
// 5 seconds between certs, and if a page comes back as a challenge it stops
// rather than retrying. Never try to get past a challenge: wait and run the
// rest later. PSA only photographs slabs graded in roughly the last five
// years; an older cert prints "none".
const CERTS = [/* '153387402', ... */]
const out = []
const psa = location.host.includes('psacard')
const cgcUrls = (text) =>
  [...new Set((text.match(/https:\/\/ccg-imaging-[a-z0-9-]+\.s3\.amazonaws\.com\/[0-9a-f-]+\/[A-Z]+[0-9-]+_(?:OBV|REV)(?:@\d+x\d+)?\.jpg/g) || [])
    .map((u) => u.replace(/@\d+x\d+/, '')))].sort((a, b) => (a.includes('_OBV') ? -1 : 1) - (b.includes('_OBV') ? -1 : 1))
if (!CERTS.length && !psa) {
  const cert = location.pathname.match(/certlookup\/(\d+)/)?.[1]
  const urls = cgcUrls([...document.querySelectorAll('img, a')].map((e) => e.src || e.href).join(' '))
  out.push(`CGC ${cert} ${urls.slice(0, 2).join(' ') || 'none'}`)
}
for (const cert of CERTS) {
  const html = await (await fetch(psa ? `/cert/${cert}/psa` : `/certlookup/${cert}/`)).text()
  if (/Just a moment|challenge-platform/.test(html)) { out.push(`# stopped at ${cert}: Cloudflare challenge`); break }
  const urls = psa
    ? [...new Set(html.match(/https:\/\/d1htnxwo4o0jhw\.cloudfront\.net\/cert\/\d+\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png)/g) || [])]
    : cgcUrls(html)
  out.push(`${psa ? 'PSA' : 'CGC'} ${cert} ${urls.slice(0, 2).join(' ') || 'none'}`)
  await new Promise((r) => setTimeout(r, 5000))
}
out.join('\n')
