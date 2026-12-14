# Bon W Bondog

A mobile-first digital menu, seven-question coffee consultant, and in-store loyalty app. The menu starts with editable sample products and stock photos. The header uses a placeholder wordmark pending the shop’s logo. The consultant uses weighted preference matching against the live product catalog.

## Run locally

Requires Node.js 24 and npm. From PowerShell:

```powershell
npm ci
npm run build
$env:ADMIN_PHONE = '+970599000001'
$env:ADMIN_PASSWORD = Read-Host 'Choose a staff password (12+ characters)'
npm start
```

Open http://127.0.0.1:3000 for the shop or http://127.0.0.1:3000/staff for the staff console. The staff credentials provision a staff account on first use. Customer registration is available from Loyalty. Use a different phone number for the customer account.

## In-store workflow

1. Sign in to the staff console and download the Shop Entrance QR from the Purchase QR tab. This opens the home page and can be printed once.
2. After collecting payment, enter the amount from the completed sale and generate its purchase QR. The staff console shows the expiry and claim status.
3. Scan the purchase QR, sign in or register as a customer, and verify the purchase to collect points.
4. When a customer unlocks a discount, verify their reward code in Customers & Rewards and redeem it at the counter. Redemption spends the required points and records the transaction.

The staff console manages products and images, quiz wording and matching options, loyalty rules, purchase status, customer points activity, and rewards. The initial rule awards one point for every 10 ILS and unlocks 10% off at 10 points. Purchase QRs expire after 30 minutes by default. Staff verifies payment before issuing a QR.

## Hosting and storage

Run the production build behind HTTPS and set `PUBLIC_ORIGIN` to the public HTTPS origin before printing QR codes. For phones on a test LAN, use the development machine's reachable HTTP origin and set `HOST=0.0.0.0`. Default binding is loopback. Use `PORT` to override port 3000.

The Express API serves the Vite build. SQLite stores products, accounts, sessions, purchases, rewards, and the ledger. Set `DB_FILE` to a persistent SQLite path and back up the database using SQLite-aware backups. Purchase claims and reward redemption run in database transactions. Changing the rules preserves the terms of previously issued QRs and unlocked rewards. Use `npm test` to run API integration tests.

## Membership and campaigns

- Customers open **بطاقة الولاء** from Loyalty and use their existing login. The card shows an opaque membership number and QR, points, stamps and available rewards.
- The account configured through `ADMIN_PHONE` manages stamp settings and campaigns under **العضويات والأختام** in the existing staff dashboard. Other staff accounts can look up members, issue purchase QRs, redeem stamp rewards and see loyalty statistics.
- To activate stamps, set the reward label, required purchases and expiration in days. Staff mark eligible purchases when generating their usual purchase QR. The signed-in customer claims that QR to receive the original points and, when eligible, one stamp. Existing purchase minimums and expiry still apply. Stamp rules are evaluated at claim time. Changed rules apply to unspent stamps. Previously issued stamp awards retain their label and expiration. Earlier purchases are excluded from the stamp program.
- Staff can scan or enter the membership code to select a customer and issue a purchase QR bound to that membership. The customer still confirms the purchase. Camera support depends on the browser. Manual entry and the phone's camera app remain available.
- Campaigns support general offers, birthdays, return visits and nearby offers. Start and end times use the staff device's timezone. Birthday matching uses Palestine time and stores only the month and day. Return campaigns measure time from the most recent verified purchase. The inbox admits at most two offers per customer every seven days. Nearby lookup happens on request with the customer's permission and compares the location in memory. The browser's coordinates are discarded after the lookup.
- Analytics use actual database records. Active and inactive count purchasing customers based on their last verified purchase. Customers without purchases have their own count. The return rate is the share of purchasing customers with two or more verified purchases. Campaign counts measure unique inbox assignments. They do not measure opens, purchases or conversion attribution.

## Free preview on Render

The Blueprint uses one Free web service with the default Render HTTPS hostname. Use a workspace with no payment method so exhausted free quotas suspend service or builds instead of producing overage charges. Use fictional accounts and transactions. Customers, staff edits, points, stamps, sessions, campaigns and push subscriptions created in this preview reset when the process stops.

1. Once push and deployment are approved, push the prepared changes to `shadi`. In Render, select **New > Blueprint**, connect only the private BON-W-BONDOG GitHub repository, select `shadi` and use the root `render.yaml`.
2. Verify the preview shows one **Free** web service with no disk, database, or paid resources. Automatic deploys are disabled. The Blueprint sets Node 24, `npm ci --include=dev && npm run build`, `npm start`, `/healthz`, `BONDOG_RENDER_DEMO=true`, and `DB_FILE=:memory:`. Render supplies `PORT` and the service binds to `0.0.0.0`.
3. Enter a test `ADMIN_PHONE` and strong `ADMIN_PASSWORD`. Apply the Blueprint to run the initial deploy. The app uses the HTTPS origin in `RENDER_EXTERNAL_URL` automatically. Leave `PUBLIC_BASE_URL` unset for the Render hostname.
4. Copy the assigned HTTPS address from the service dashboard. Check `/healthz`, the homepage, menu, quiz, and one complete test purchase and redemption. Restart the service and confirm preview records reset.
5. Open `/share` at that real HTTPS address. Download the PNG and SVG and scan each with a phone to verify it opens the assigned HTTPS homepage. The same page can print a branded poster for the preview.

[Render Free limits](https://render.com/docs/free) · [Blueprint reference](https://render.com/docs/blueprint-spec) · [Render environment variables](https://render.com/docs/environment-variables)

### Persistent storage for real customers

Render Free web services sleep after 15 minutes without inbound traffic. File-backed SQLite would also lose data on sleep, restart, or redeploy, and persistent disks require paid Render compute. Render Free Postgres expires after 30 days and the app uses SQLite APIs. A separate Turso Free database is a possible SQLite-compatible durable store within its free quotas. It requires an approved remote database adapter, a data migration, and regression tests for transactions and duplicate claims across restarts. Keep the existing local database and its backups until a durable setup has been verified. [Render Free limits](https://render.com/docs/free) · [Turso Free plan](https://turso.tech/pricing)

### External service costs

The browser loyalty card, QR downloads, PWA and in-app offers require no paid subscriptions. Web Push uses free-to-generate VAPID keys, and queued notifications wait while the Free service sleeps. Google Wallet requires an issuer account, service-account credentials, and publishing approval. Apple Wallet production signing generally requires an Apple Developer Program membership at US$99 per year. Leave Apple Wallet unconfigured for the zero-cost preview unless you already have eligible signing credentials. [Google Wallet issuer onboarding](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/issuer-onboarding) · [Apple membership fees](https://developer.apple.com/help/account/membership/program-enrollment/)

### SQLite backups

Use SQLite's online backup API for a consistent snapshot while the service is live. Create a protected backup directory, set `BACKUP_FILE` to a new path, and run this in a shell with the app's `DB_FILE` set.

```sh
node --input-type=module -e 'import {DatabaseSync,backup} from "node:sqlite"; const db=new DatabaseSync(process.env.DB_FILE,{readOnly:true}); try { await backup(db,process.env.BACKUP_FILE); } finally { db.close(); }'
```

For a file-backed local installation, store an encrypted copy separately. Check the copied file with `PRAGMA integrity_check` and test restoration using an isolated instance. To restore, stop the app, retain the current database and any WAL/SHM files separately, restore the verified snapshot to `DB_FILE`, and restart. Retain a pre-upgrade backup even though the extension creates supplemental tables only.

### Apple Wallet

Create a Pass Type ID and matching certificate in the Apple Developer account. Set `APPLE_PASS_TYPE`, `APPLE_TEAM_ID`, and `APPLE_AUTH_SECRET` (a stable random secret of at least 32 characters). Supply PEM paths through `APPLE_CERT_FILE`, `APPLE_KEY_FILE`, and `APPLE_WWDR_FILE`, using the Apple WWDR intermediate that issued the pass certificate. Set `APPLE_KEY_PASSPHRASE` when the PEM key is encrypted. Keep the files in server secret storage.

The signed pass uses the membership QR and contacts the HTTPS web service to register for updates. Its worker sends pass refresh signals through APNs. Optional `APPLE_SHOP_LATITUDE` and `APPLE_SHOP_LONGITUDE` enable relevance suggestions only for customers who enable that setting. Wallet decides when to show the pass. Confirm installation, update delivery and relevance on a real iPhone before enabling this publicly. [Apple Wallet passes](https://developer.apple.com/documentation/walletpasses) · [Apple pass certificates](https://developer.apple.com/help/account/capabilities/create-wallet-identifiers-and-certificates)

### Google Wallet

Enable the Wallet API, complete issuer onboarding, and authorize a Google service account for that issuer. Set `GOOGLE_WALLET_ISSUER` to the issuer ID, `GOOGLE_WALLET_CLASS` to the class suffix, and `GOOGLE_WALLET_KEY_FILE` to the private service-account JSON path. An existing approved class can be reused. The first save request creates the configured class if needed and submits it for review. Google controls class approval and issuer publishing access.

The integration creates loyalty objects, signs Save links, queues updates when balances change, and mirrors active accepted offers to the pass as text messages for consenting customers. Google Wallet alerts are not enabled by this integration. [Google loyalty cards](https://developers.google.com/wallet/retail/loyalty-cards) · [Google Wallet messages](https://developers.google.com/wallet/reference/rest/v1/Message)

### Web Push

Generate a stable VAPID key pair with `npx web-push generate-vapid-keys`. Set `VAPID_SUBJECT` to your contact URI and set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in the server environment. Customers can enable push on compatible browsers and revoke their account's subscriptions from the card. Promotional push also requires marketing consent. The SQLite delivery queue handles welcome, purchase, proximity to a stamp reward, reward availability, stamp reward expiration and campaign notices. Campaigns without push still appear in the consented inbox. The worker checks queued work while the server is running. Verify delivery on each supported browser or installed PWA before operating a campaign.

## Local verification

On Windows PowerShell, use `npm.cmd install`, `npm.cmd test`, `npm.cmd run build`, and `npm.cmd start`. To load a local env file, use `node --env-file=.env start.mjs`. See `.env.example` for the configuration names. Use isolated databases and credentials for testing.

### Extension verification and file inventory

- Eight automated tests passed. They cover the existing catalog, quiz, staff authorization, points and redemption flows, plus membership, targeted purchase QRs, replay prevention, stamps, campaign consent, inactivity, nearby offers, sharing formats, data migration, the Arabic/RTL entry, PWA cache boundaries, Google Wallet signing against a mock provider, Web Push enrollment and Render startup with a simulated Render HTTPS origin.
- The production build succeeded. The local Express smoke check returned HTTP 200 for the original routes, membership, sharing, the manifest, the service worker and the health check. A temporary test certificate produced an Apple Wallet pass archive and exercised device registration, listing, refresh and unregistration.
- Browser launch approval was declined. Desktop and mobile rendering, real QR scans, native wallet installation, live push delivery and the public address still require verification.
- Updated entry points and infrastructure include `main.jsx`, `staff.jsx`, `server.mjs`, `start.mjs`, `index.html`, `package.json`, `package-lock.json`, `.gitignore`, `README.md` and `shop.test.mjs`.
- New feature files are `membership.mjs`, `membership-ui.jsx`, `membership.css`, `offers.mjs`, `offers-ui.jsx`, `sharing.mjs`, `apple-wallet.mjs`, `google-wallet.mjs` and `browser-push.mjs`. New tests are `integrations.test.mjs`, `pwa.test.mjs` and `render.test.mjs`.
- New configuration and assets are `.env.example`, `render.yaml`, `public/manifest.webmanifest`, `public/offline.html`, `public/sw.js`, `public/app-icon-192.png`, `public/app-icon-512.png` and the three branded icons under `wallet-assets/`.
- The SQLite extension creates membership records for existing customers and adds tables for assigned purchases, stamp eligibility, issued stamps, stamp rewards, birthdays and campaign assignments. Configured providers add dedicated pass and push tables. The migration keeps the original tables and data. The local Git checkpoint is `checkpoint/before-loyalty-extension` at `b130594`.
