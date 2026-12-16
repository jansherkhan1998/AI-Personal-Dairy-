# Personal Diary (PWA)

Mobile-first, offline-first daily expense & income tracker.
Vite + React (JavaScript) + Tailwind CSS + Firebase Firestore + `vite-plugin-pwa`.

## 1. Run it

```bash
npm install
npm run dev        # http://localhost:5173 (also reachable on your LAN)
```

`npm run dev` / `npm run build` first run `scripts/generate-icons.mjs`, which creates the PNG app icons in `public/`.

```bash
npm run build      # production build in dist/
npm run preview    # serve the production build (service worker is active here)
```

> The service worker (offline mode + install prompt) only runs on the **production build** and only on
> `https://` or `localhost`. Test offline mode with `npm run build && npm run preview`.

## 2. Publish Firestore security rules (important)

Open Firebase Console -> **Firestore Database** -> **Rules**, paste the contents of `firestore.rules`, and **Publish**
(or run `firebase deploy --only firestore:rules`). Without this, Firestore either rejects writes (production mode)
or is wide open until the test-mode expiry date.

Also make sure a Firestore database exists (Firebase Console -> Firestore Database -> Create database).

Security model: there is no login. Records live under `workspaces/{secret key}/transactions`, so **anyone who knows
your key can read and write your data**. Use a long random key (tap *Generate* on first launch) and keep it private.

## 3. Install on Android

1. Deploy `dist/` to any HTTPS host (Firebase Hosting, Vercel, Netlify, Cloudflare Pages...).
   For Firebase Hosting: `firebase init hosting` (public dir `dist`, single-page app: yes), then `firebase deploy`.
2. Open the site in Chrome on your phone, menu (⋮) -> **Add to Home screen / Install app**.
3. Open it once while online, then it works fully offline. Entries save locally and auto-sync when you're back online.

## 4. Using it

- **First launch:** pick (or generate) your Secret Workspace Key. Enter the same key on another device to sync.
- **Home:** Expense / Income toggle, amount, category, payment method, date & time, note.
- **History:** live totals for the filtered view, search, date presets, category / method / type filters, sorting, edit & delete.
- **Stats:** month-by-month category breakdown, CSV export, JSON backup & restore.
- **Settings:** workspace key, currency symbol, optional 4-digit PIN (casual privacy lock stored on the device; forgotten PIN can be reset with your workspace key).

## 5. Data model

`workspaces/{key}/transactions/{id}`:

```
{ type: 'expense' | 'income', amount: number, category: string, method: string,
  note: string, date: number (ms since epoch), createdAt: number, updatedAt: number }
```
