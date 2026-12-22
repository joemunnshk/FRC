# iPhone and Android apps

The website's own code (`apps/web`), built with `--mode app` and wrapped by Capacitor.
`apps/web/src/lib/platform.ts` lists what differs from the website.

- **Inside the app:** every page, all card data, search, fonts. About 25 MB, and it works offline.
- **From the website:** card photos, which are over 800 MB. They need a connection.
- **Only in the apps:** My cards, the lists of cards a person owns or wants (`apps/web/src/lib/myCards.ts`). Saved on the phone.
- **Timeline:** the website's `public/timeline` page, adjusted by `apps/web/scripts/app-files.mjs`. The build stops if that page changes in a way the script does not expect.
- **New cards** reach people who have the app only through a new app version.

From the repository root:

    npm run sync --workspace=apps/mobile   # build and copy into both projects
    npm test --workspace=apps/mobile       # check at phone sizes (needs Chrome)

`.github/workflows/mobile.yml` compiles both on GitHub when `mobile-app` is pushed.
Icons and launch screens: `node scripts/icons.mjs`, from this folder.
Never commit signing keys. This includes `.jks`, `.keystore`, `.p12` and `.p8` files.
