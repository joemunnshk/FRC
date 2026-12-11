# Starter guide

Welcome! This is a short guide to working on the Fictional Rookie Cards site, written for UI work.

## What the site is

[fictionalrookiecards.com](https://fictionalrookiecards.com) lists the first trading card of fictional characters (Pikachu, Mario, Batman and so on). It is a static site built with Vite, React and TanStack Router. Cloudflare Pages builds `main` and puts it live in a minute or two.

## Running it on your computer

You need Node.js (version 20 or newer) and git.

```bash
git clone https://github.com/joemunnshk/FRC.git
cd FRC
npm install
npm run dev:web
```

Open the address it prints (usually `http://localhost:5173/`). Changes to the code show up as you save.

To check that a full build works before you open a pull request:

```bash
npm run build:web
```

## Where the UI lives

| What | Where |
|---|---|
| Home page | `apps/web/src/routes/index.tsx` |
| Site-wide styles | `apps/web/src/index.css` |
| Lists (rookies, Pokémon and others) | `apps/web/src/routes/$list.tsx` |
| A card's own page | `apps/web/src/routes/cards.$cardId.tsx` |
| Page frame (header, footer) | `apps/web/src/routes/__root.tsx` |
| Shared pieces | `apps/web/src/components/` |
| The current design rules | `DESIGN.md` and `PRODUCT.md` in the root folder |

## Please leave these alone

The card data is checked by hand and by scripts, so please don't edit these unless Joe asks:

- `apps/web/src/data/` (the cards and their details)
- `apps/web/public/cards/` (card photos)
- `scripts/`

If you spot a mistake in a card, tell Joe instead.

## How changes get onto the site

`main` is protected: changes go in through a pull request, and Joe approves them.

1. Make a branch: `git checkout -b my-change`
2. Make your changes and commit them.
3. Push the branch: `git push -u origin my-change`
4. Open a pull request on GitHub and say what you changed. Screenshots (desktop and phone) help a lot.
5. Joe reviews it. Once it's merged, it goes live by itself.

Small pull requests are easier to review than one big one.

## Things to keep working

- Phones: a lot of visitors are on mobile, so check a narrow window too.
- Card photos: they're meant to fill their tile, so please don't add padding or borders that shrink them.
- The "Hide stickers" and "Hide oddballs" boxes on the lists swap cards in and out. Give them a try after changing a list page.
- Links to `/cards/<id>/` must keep working, because other sites link to them.

Thanks for helping!
