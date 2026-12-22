\# ORO Roasters — Restaurant Management \& Ordering System



A custom restaurant ordering and management application developed for ORO Roasters.



\## Features



\### Customer Experience

\- QR-based table ordering.

\- Digital food and beverage menu.

\- Menu selection and cart management.

\- Customer information collection at checkout.

\- Direct ordering without a table QR code.

\- Order tracking.

\- Manual mobile wallet payment submission.



\### Restaurant Administration

\- Admin dashboard and order management.

\- Menu management.

\- Table and QR-code management.

\- Payment-reference review and verification.

\- Restaurant settings and content management.



\### Payment System

\- Manual mobile wallet payment workflow.

\- Customer transaction-reference submission.

\- Admin payment verification and rejection.

\- No live payment gateway integration or automated provider callbacks.



\## Technology Stack

\- Frontend: React, TypeScript, Vite

\- Backend: Node.js, TypeScript

\- API: tRPC

\- Database: MySQL

\- ORM: Drizzle ORM

\- Styling: Tailwind CSS



\## Project Structure



| Directory | Description |

|---|---|

| `client/` | Frontend application |

| `server/` | Backend and API |

| `shared/` | Shared types and definitions |

| `drizzle/` | Database schema and migrations |

| `scripts/` | Utility scripts |

| `.github/` | GitHub Actions and repository configuration |



\## Getting Started



\### Requirements

\- Node.js

\- pnpm

\- MySQL

\- Git



\### Installation



Clone the repository:



```bash

git clone https://github.com/jarinsabahiiuc/oro-roasters-restaurant.git

cd oro-roasters-restaurant

```



Install dependencies:



```bash

pnpm install

```



Create your environment file in PowerShell:



```powershell

Copy-Item .env.example .env

```



Configure the database connection and required secrets in `.env`.



Check available scripts:



```bash

pnpm run

```



Never commit `.env` or files containing credentials.



\## Documentation

\- \[Project Handoff](ORO\_HANDOFF.md)

\- \[Production Readiness](ORO\_PRODUCTION\_READINESS.md)

\- \[Local Network Testing](ORO\_LOCAL\_LAN\_TESTING.md)



\## Project Status



The source code is available on GitHub. Final acceptance testing, security review, and production-readiness checks are still in progress.



This project should not be considered production-ready until those checks are completed.



\## Repository



https://github.com/jarinsabahiiuc/oro-roasters-restaurant

