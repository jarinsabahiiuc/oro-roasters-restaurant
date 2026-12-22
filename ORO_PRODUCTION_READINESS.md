# ORO Roasters Production Readiness

## Local development

1. Install the pinned pnpm/toolchain versions declared in `package.json`.
2. Create a local environment file from `.env.example`; do not commit it.
3. Configure a local PostgreSQL database, `DATABASE_URL`, and `JWT_SECRET`.
4. Run `pnpm dev`.
5. Set `VITE_PUBLIC_APP_URL` only when QR codes must use an origin other than the running app origin.

## Required configuration

- `DATABASE_URL`: PostgreSQL connection string.
- `JWT_SECRET`: long random production secret.
- `DB_DRIVER`: `tcp` for a resident PostgreSQL process or `http` for supported HTTP drivers.
- `AUTH_PROVIDER`: normally `local`.
- `VITE_PUBLIC_APP_URL`: public HTTPS application origin used by generated QR codes.

## Database and migrations

Database migrations require explicit approval before production execution. Existing migrations are application files, but deployment should apply and verify them in a controlled environment first. Never reset or truncate production restaurant data.

The latest service-request cancellation extension uses the existing `type` and `status` text columns; `drizzle/schema.ts` documents `request_cancellation`, `approved`, and `rejected` values but no schema or migration change is required. Existing records and relationships remain compatible.

## QR codes

Individual QR codes contain table tokens and shared QR codes open `/qr`. `VITE_PUBLIC_APP_URL` should be the deployed HTTPS origin with no trailing path unless the application is intentionally hosted below a base path.

For local-phone testing, use the workstation LAN address and ensure firewall/router access; `localhost` from a phone is not the workstation.

## Manual wallet payments

bKash and Nagad are manual workflows. Configure receiver numbers only in the approved application configuration. Real-money operation requires provider/account verification and explicit approval. No credentials or receiver numbers are included here.

Live provider credential/API verification was not completed unless separately approved and configured. Counter payment and the isolated wallet submission/verification database flows remain testable without real-money activation.

Inventory and Recipes admin UI sections are intentionally excluded. Their database tables and backend support remain intact for compatibility and must not be deleted or reset.

## Admin manual wallet configuration

Super Admins can open `/admin/settings`, enable bKash and/or Nagad, enter the restaurant receiving number, and save. The customer checkout then shows only enabled, valid methods and the configured number. This is manual reporting only: there is no automatic gateway verification or callback.

## Direct and table orders

Both QR/table and direct website checkout use the same order creation/pricing/duplicate-submission services. Direct orders have no table ID and are labeled as direct website orders in tracking/admin/kitchen.

## Cancellation and service requests

Customers can request assistance, a bill, or cancellation from order tracking. Cancellation requests are accepted only for pending or accepted orders and are review items for staff; they do not automatically cancel the order. Staff resolve requests in the dashboard and use existing order controls to cancel when appropriate.

## Storage

Gallery/menu uploads require the configured platform/object-storage variables. Production storage availability should be tested before launch.

## Backups and recovery

Maintain encrypted PostgreSQL backups, document restore procedures, test restores in a non-production environment, and retain application/source backups separately. Never use destructive database operations for routine testing.

## Deployment blockers

- Approved production database and migration plan.
- Approved production secrets/environment.
- Public HTTPS application URL and DNS.
- Storage configuration.
- Wallet receiver/account configuration, if wallets will be offered.
- QR origin verification on physical mobile devices.
- External merchant/provider approval and credentials for live wallet verification.

## Build

Run:

```sh
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

## Current verification evidence

- 23 test files and 244 tests passed in the final automated run.
- Typecheck, lint, and build passed.
- Local shared `/qr` and individual table routes were browser-tested.
- LAN URL `http://192.168.10.217:3000/qr` returned HTTP 200 and loaded active tables in a LAN browser; physical-phone confirmation is not available in the current tool session.
- Isolated PostgreSQL acceptance passed for cancellation approval/rejection and wallet rejection.
- A fresh isolated browser lifecycle moved a temporary order Pending → Accepted → Preparing → Ready → Served and tracking reflected Served with the correct item/totals.
- Every admin route rendered in a temporary super-admin browser session; exhaustive mutations were not performed for every route.

## Outstanding external items

- Authentic ORO food photographs were not present in the workspace; no supplied image assets were available to map.
- Live bKash/Nagad merchant/provider verification requires approved credentials/configuration and was not claimed.
- Full physical-phone QR confirmation requires the user's phone and network.
