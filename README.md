# Scripture Streak

An independent React + Vite scripture-reading app.

## Run locally

1. Install Node.js 20 or newer.
2. Clone this repository.
3. Run:

```bash
npm install
npm run dev
```

To create a production build, run `npm run build`.

## Current implementation

- Home screen with current streak and total reading days.
- Book of Mormon, Old Testament, and New Testament book catalogs.
- Chapter navigation and verse selection.
- Local reading-place storage and daily streak tracking in the current browser.
- King James Version chapter text loaded from bible-api.com.

## Not implemented yet

This is the first independent code foundation, not a complete recreation of every feature from the original Base44 app. The following work remains:

- Connect the public-domain 1920 Book of Mormon verse dataset.
- Add the meaning-based quiz and pass/retry flow.
- Add secure account registration/login and cloud-synced progress.
- Add friend profiles, requests, and in-app reminders.
- Add tests and verify the complete reading flow.

No API secrets are included. Any future AI quiz integration must call its provider from a server-side endpoint and keep its API key out of the browser.

## Data and privacy

Until account sync is implemented, reading progress is stored only in this browser's local storage. Clearing browser data can erase it. The app does not currently provide friend features, server-side accounts, or cross-device sync.
