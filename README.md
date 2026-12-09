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
