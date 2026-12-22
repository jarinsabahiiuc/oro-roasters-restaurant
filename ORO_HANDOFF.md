# ORO Roasters Handoff

## Feature checklist

- [x] Customer QR entry and shared-table selection
- [x] Individual table QR entry
- [x] Menu browsing, cart, checkout, and order creation
- [x] Independent same-table orders
- [x] Customer tracking and receipt text
- [x] Historical order-status sections
- [x] Pending tab current-status filtering
- [x] Admin and kitchen status workflow
- [x] Counter and manual wallet payment workflows
- [x] Staff wallet rejection workflow without live provider credentials
- [x] Menu/categories/pricing/availability
- [x] Gallery and storage integration surfaces
- [ ] Inventory/recipes admin UI — intentionally excluded
- [x] Staff roles and permissions
- [x] Waiter and bill requests
- [x] Customer cancellation requests for staff review
- [x] Direct website orders without table association
- [x] Mandatory checkout name and phone validation
- [x] Admin-configured manual bKash/Nagad settings
- [x] Staff approve/reject cancellation requests and customer-visible outcomes
- [x] Customer feedback
- [x] Reports, offers, settings, and existing admin features

Items requiring external operation or approval are listed under known limitations.

## Local development

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Use an approved local PostgreSQL environment. Do not copy secrets into source control.

## Production build

```sh
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

The Dockerfile provides a multi-stage container build, but public deployment is not requested or performed here.

## Admin setup

Create/assign staff through the application's authentication and staff-role process. Restrict super-admin role assignment.

## QR setup

Set `VITE_PUBLIC_APP_URL` to the deployed HTTPS public origin, build/rebuild the frontend, then generate shared and individual QR codes from the Tables admin page. The shared QR opens `/qr`; individual codes open `/t/<table-token>`.

## Payment configuration

Counter payment is available. Manual bKash/Nagad receiver numbers require approved configuration. No live gateway or real-money activation is included.

## Known limitations

- Public DNS, HTTPS, and production URL must be provided externally.
- Production storage and wallet receiver configuration must be approved and tested.
- Browser/device checks requiring credentials or a physical phone remain manual.
- Production migrations require explicit approval.
- Chunk-size advisory remains in the production build.
- Repository/Git initialization and hosting actions are intentionally not performed.
- Live merchant/provider wallet verification remains dependent on approved credentials and account setup.
- Physical phone direct/QR checkout, LAN, and live wallet approval require manual user verification.
- Wallet rejection and customer-visible failed status can be tested in isolation; live provider confirmation remains external.
- Full physical-device QR, customer cart/checkout, and staff-browser acceptance require manual/approved test sessions beyond isolated automated and local-browser checks.
- Inventory and Recipes database/back-end support is preserved for data compatibility, but there are no Inventory or Recipes admin pages or navigation links.
- No authentic ORO food photograph assets were supplied in the workspace, so menu-image integration remains externally blocked.

## Backup and recovery

Timestamped source backups are under `work/backups/`. Production PostgreSQL backups, encryption, restore tests, and recovery RTO/RPO are operational requirements to complete with the deployment owner.
