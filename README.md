# ORO Roasters

### Restaurant Ordering and Management System

A custom web-based restaurant platform for ORO Roasters, featuring QR-based ordering, digital menus, order tracking, and restaurant administration.

---

## Features

- **QR-Based Ordering** - Customers can access the restaurant menu and order through table QR codes.
- **Digital Menu** - Browse food and beverage items, select options, and manage a cart.
- **Direct Ordering** - Place orders without scanning a table QR code.
- **Order Tracking** - Follow the progress of submitted orders.
- **Administration** - Manage orders, menu items, tables, QR codes, and restaurant settings.
- **Manual Wallet Payments** - Submit transaction references for administrator verification.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, TypeScript |
| API | tRPC |
| Database | MySQL |
| ORM | Drizzle ORM |
| Styling | Tailwind CSS |

## Project Structure

| Path | Description |
|---|---|
| `client/` | Frontend application |
| `server/` | Backend application and API |
| `shared/` | Shared application types and definitions |
| `drizzle/` | Database schema and migrations |
| `scripts/` | Build and utility scripts |
| `.github/workflows/` | GitHub Actions workflows |

## Getting Started

### Requirements

- Node.js
- pnpm
- MySQL

### Installation

Clone the repository:

```bash
git clone https://github.com/jarinsabahiiuc/oro-roasters-restaurant.git
cd oro-roasters-restaurant
```

Install dependencies:

```bash
pnpm install
```

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Configure the required environment variables and MySQL connection in `.env` before starting the application.

### Available Commands

| Command | Description |
|---|---|
| `pnpm dev` | Start frontend and backend development servers |
| `pnpm dev:api` | Start the backend development server |
| `pnpm dev:web` | Start the frontend development server |
| `pnpm build` | Build frontend and backend |
| `pnpm start` | Start the built application |
| `pnpm test` | Run the test suite |
| `pnpm typecheck` | Run TypeScript checks |
| `pnpm lint` | Run Oxlint |
| `pnpm db:generate` | Generate database migrations |
| `pnpm db:migrate` | Apply database migrations |

## Payment Information

The application includes a manual mobile wallet payment workflow. Customers submit transaction references, which administrators can review and verify. This is not a live payment gateway integration.

## Project Documentation

- [Project Handoff](ORO_HANDOFF.md)
- [Production Readiness](ORO_PRODUCTION_READINESS.md)
- [Local Network Testing](ORO_LOCAL_LAN_TESTING.md)

## Project Status

The project is under active development and final verification. Production deployment and hosting readiness have not yet been confirmed.

## Repository

[GitHub Repository](https://github.com/jarinsabahiiuc/oro-roasters-restaurant)

---

*Developed for ORO Roasters.*
