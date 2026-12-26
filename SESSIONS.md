# FRC working brief for the five topic chats

Written 15 Dec 2026 when the work was split into Card Research, UI, Socials,
SEO & Growth and QA & Audits. Read this first, then the memory index
(MEMORY.md) for Joe's rulings. Keep each chat to its own topic; if work
belongs to another chat, tell Joe which one.

## How to work

- Joe also uses Grok and Cursor agents on this repo, so expect commits and
  files you didn't make. Run `git status` and `git pull --rebase` before
  editing, never revert their work, and commit your own promptly.
- Repo: /Users/joemunns/Documents/FRC. Site: fictionalrookiecards.com on
  Cloudflare Pages. Push straight to `main` of joemunnshk/FRC; it deploys in
  1 to 3 minutes. The "Bypassed rule violations" notice on push is harmless.
- Joe's standing instruction: push without asking, keep going, don't stop to
  ask when a settled rule answers the question. Exception: "show me… don't
  push" means a mockup in the preview only.
- Build: `cd /Users/joemunns/Documents/FRC; export PATH="$HOME/.local/node/bin:$PATH"; npm run build:web 2>&1 | grep -E "prerendered|rror"` (about 8 minutes).
- Typecheck: `cd apps/web && npx tsc --noEmit -p tsconfig.app.json`.
- Audit: `node scripts/audit.js` (`AUDIT_ALL=1` for every finding).
- New entries: run `python3 scripts/added-dates.py` before committing.
- Preview: `.claude/launch.json` config "frc-dist" serves apps/web/dist.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Copy: British English, no em dashes (CLAUDE.md), no research-process text
  in public notes.
- Never bypass Cloudflare, CAPTCHA or bot checks (TCDB, eBay search, COMC,
  Beckett, PriceCharting, Suruga-ya, Coleka pages, t206cards.com). Stop when
  blocked. Reddit is blocked by policy in both browsers.
- Don't use Bulbapedia, Bulbagarden Archives, TCG Collector or Elite Fourum
  images, or photos watermarked "no reposting" / 無断転載禁止.
- Joe's personal email is private. Email is draft-only. Never type passwords.
- rm: literal full paths only, no globs, no `bash -c` with rm.
- Wikipedia/Fandom User-Agent: `FRC-site-builder/1.0 (https://fictionalrookiecards.com)`.

## Data and images

- Entries: apps/web/src/data/cards.json. Details: card-details.json
  (description, funFacts ≥2, estimatedValue, gradedPrices, exampleCert,
  sources, credit).
- Oddballs: `oddball:true` + `ordinaryInstead` → an "ordinary-only" entry.
  Cameos: `cameo:true` + `starringInstead` → a "starring-only" entry.
  Stickers need a first non-sticker card too.
- `setInfo` "; shown: …" describes a photo of a different card.
- Images: original in .image-originals/<file>; crops in
  scripts/images/crops.tsv (fractions), rotations in rotate.tsv (`90` =
  clockwise); then `scripts/images/reprocess.sh listfile`.
- Faces: scripts/images/head-sources.json, then regenerate
  apps/web/src/data/heads.json. A stand-in copies its face from the original.
- Leads list: CHARACTERS-TO-INDEX.md.

## Card Research: open items

- Joe’s ruling (26 Dec 2026) — The earliest licensed card picturing a
  character counts even when they appear only in the background. For
  Haazareth Emerald, Amethyst and Heliodor, use the 2026 Magic: The
  Gathering Regal promo *Doctor Doom, King of Latveria* (P 0001) as the
  rookie for all three. Mark each as a cameo. A later starring appearance
  does not supersede it.

- About 27 entries have no photo; 49 oddballs wait for a standard stand-in
  photo; 6 cameos wait (four Seinfeld, Bill Rizer, Jack); 5 oddballs whose
  ordinary card has no photo. See `AUDIT_ALL=1 node scripts/audit.js`.
- No ordinary card found yet: Squid Game, Peaky Blinders, Detroit, Uncharted
  characters, RDR, Portal, Mass Effect, Gears, Totoro, Olimar, Candy Crush,
  Dora, GTA, Sly, Indian characters.
- Unknown numbers: Akuma (UFS SF03), Tiana and Rapunzel (Topps Disney
  Princess).
- Leads in CHARACTERS-TO-INDEX.md: Arale, Kenshiro, Kinnikuman.
- Waiting on Joe: photos of his 2012 Bandai Uncharted Elena and Schäfer
  cards; whether an 18 to 20 cm Jump "Hoyoyo Card" leaf counts (Arale).
- Finding Nemo: settled. #01 ‘Father Marlin’ shows a small Nemo in the bottom border, so it is his first card, as a cameo. #02 ‘Nemo’ is the card shown when cameos are hidden.

## UI: state as of 15 Dec

- Hero tagline: "The definitive archive of every single Fictional Rookie
  Card." in italic Instrument Serif, with a soft page-colour pool behind the
  lockup to quiet the eye mesh.
- Colour: the blue-to-red ramp stays on the header bar, Random FRC, the
  hero year and the site rules. Everything below the year on the home page
  is white (block at the end of apps/web/src/index.css). Joe, 15 Dec: card
  pages and the method page go white the same way. On a card page the
  franchise label, the note labels and the links are plain white. On the
  method page the section headings and the links are plain white.
- Opened card: the description, the notes, the fun facts, the year and the
  set line are nearer white (#e8e8ec) so they contrast with the page. The
  character's name stays pure white. The small section labels stay faint.
- Badge logo arcs were re-centred with dx (Logo.tsx and the two SVGs).
- Phones: a card opens /cards/<id>/ with a Random button; the overlay is
  desktop only.
- Rule (Joe, 16 Dec): buttons are never translucent; the mesh must not show
  through a control. Solid fills are --ctl-solid / -hover / -on. In DESIGN.md
  under Don'ts.
- Desktop filters (16 Dec): one line (A1), each switch with its own (i).
  The side rail (C2) was tried and dropped the same day. Under 1240px the
  row tightens; the Pokémon list is the widest, check it at 1024.
- Down to footer (16 Dec): Back to top's bubble with the arrow turned down,
  fixed near the window's bottom on Back to top's column. A click scrolls
  so Back to top lands exactly under the pointer. Phones: both are the
  same round button in the corner above the search bar.
- Random FRC on an opened card, and the pop-up's X, are the top bar's plain
  white button, not the gradient (Joe, 20 Dec, later the same day). The card
  page shows its Random on phones only: wider screens have the top bar's.
- Header words (search placeholder, Press /, Daily Game, Suggest Changes) are
  white, not grey; hover and current page are an underline (20 Dec).
- Even rows (Joe, 20 Dec): the four switches are 4 in a line from 1024px, 2
  over 2 below it, never 3 and 1. The six hero cards are 6 in a line, or 3
  over 3 from 861 to 1000px, never 5 and 1.
- Home page search box (20 Dec): "slim frame", white words on solid black
  inside a thin raised rim drawn as box-shadow. Last block in index.css.
- Hooks (20 Dec): src/data/hooks.json holds one surprising line for each of
  the most famous cards, taken from the entry itself. It shows under the
  name and on the share image. After changing a hook, price, year or photo
  of one of these, run `python3 apps/web/scripts/sharecards.py <id>` (Mac,
  needs scripts/images/build.sh) and commit public/share. Other cards share
  their own photo: Cloudflare's free plan stops at 20,000 files and dist has
  about 15,400.
- Rookies opens on Most iconic, not oldest (20 Dec). Other lists unchanged.
- Top bar: Daily Game and Suggest Changes are plain words, Random FRC is the
  one white button (20 Dec). Daily Game took Suggest Changes' place in the
  four hero shortcuts.
- Daily game at /daily/ (src/lib/daily.ts, daily-pool.json): faces only until
  the answer, because slab labels print the year. Don't reorder or add to the
  pool mid-day: it changes everyone's puzzle.
- Scheduled task frc-featured-prices checks the six hero cards' prices every
  Thursday.
- Fewer outlines (Joe picked "plain list", 20 Dec): hero shortcuts are words
  with a thin line, card badges small dark labels, switches have no box.
  Fills are the page colour so the mesh stays hidden. Last block in index.css.
- First-visit fixes (Joe, 20 Dec): a search looks in every list unless a
  franchise, Pokédex or Hall of Fame filter is on, best match first
  (findElsewhere in Gallery.tsx). The hero panel and shortcuts hide while
  searching; on a phone the whole hero does. The definition of a fictional
  rookie card sits under the tagline. Gallery prices say "ungraded" like the
  hero. Joe does not want the graded price shown instead.
- Gallery cards stay upright (Joe). Tiles have a rotate button: always shown
  on the pictures in src/data/sideways.json, on hover for the rest. After
  adding a 90 or -90 line to rotate.tsv run
  `python3 scripts/images/sideways.py`.
- Phone card pages show the year, name and one-line story above the picture.
- Daily game keeps a streak in localStorage (frc-daily-stats). Joe does not
  want it built out further for now.
- Hooks now cover 220 cards. The first Mickey Mouse is an oddball (Joe).
- Lists draw 60 cards, then 120 more per press of Show more (Joe, 20 Dec;
  FIRST_TILES and MORE_TILES in Gallery.tsx). prerender.mjs puts plain links
  to the rest in a noscript block, so search engines still reach every card.
- Tile labels explain themselves on hover or tap, stay on one line, and
  "Franchise first" now reads "First Disney card" (TileTags). On phones it
  drops the word "card" when there are two or more labels.
- The definition under the tagline uses the tagline's own font (Joe).
- /history/ is one scrolling timeline (Joe, 22 Dec): the old cards from
  history.json, then about 56 famous first cards. Data is
  src/data/timeline.json, written by `python3 apps/web/scripts/timeline.py`
  (edit FEATURED there; run it after changing hooks or history.json).
- Phone search bar is position:fixed; the old script that moved it under
  the Safari URL bar made it shake. Placeholder is white. Its glass is a
  ::before that runs 160px below the bar, so it fills behind iOS 26
  Safari's floating address bar. iPhone gap above the address bar halved.

## Socials: state as of 15 Dec

- Handles: Instagram fictionalrookiecards, X @FictionalRC, YouTube
  @fictionalrookiecards, Reddit u/fictionalrookiecards (Joe set up Reddit
  himself; add it to apps/web/src/lib/social.ts once it is live).
- Tagline everywhere: "The definitive archive of every single Fictional
  Rookie Card." X, Instagram and YouTube updated with the centred avatar and
  new banners (YouTube banner may lag). Assets in FRC/brand/.
- Joe still needs to add the website link in the Instagram app (web can't).
- Reddit: new accounts get filtered for links; comment helpfully for a week
  or two before posting the site.

## SEO & Growth: state as of 15 Dec

- Google Search Console and Bing Webmaster Tools (imported from GSC, sitemap
  submitted) are on Joe's personal Google account. Cloudflare Crawler Hints
  is on. Analytics: Cloudflare Web Analytics only, cookie-free; no GA by
  choice.
- Card pages carry BreadcrumbList plus WebPage/CreativeWork JSON-LD; the
  build writes llms.txt and llms-full.txt (apps/web/scripts/prerender.mjs).
- Page title stays "The first card for every character" for search (Joe
  decided 16 Dec). The on-page tagline is separate and has already changed.
- Check Search Console and Bing about monthly.

## QA & Audits: state as of 15 Dec

- Audit counts: A 5, B 111 orphans (kept on purpose as evidence; one false
  positive, harry-potter-2001-wotc-psa-back.jpg, used in extraImages),
  F cameo 6, F oddball 49, F different card 1 (Merida), landscape 2 (Donphan
  and Suicune square stickers).
- Review outputs end to end, not just data (test generated eBay/Mercari
  links). Reader corrections: see CORRECTIONS.md and the corrections-safety
  memory.
