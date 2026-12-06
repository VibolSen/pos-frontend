# POS System Management — Frontend (`pos-frontend`)

Modern, role-based **Point of Sale (POS) Terminal & Retail Back-Office Web Application** built with **Next.js 16 (App Router)**, **React 19**, **TypeScript 5**, and **Tailwind CSS 4**, with full **English / Khmer (`EN` / `ខ្មែរ`)** localization and **USD / KHR** dual-currency support.

> **Backend API Repository:** [VibolSen/pos-backend](https://github.com/VibolSen/pos-backend)

---

## Key Features

- **POS Register Terminal (`/pos`)**
  - Fast catalog search, category pills, barcode/SKU scanning, and customizable **Favorites** quick-access filter
  - Interactive cart with quantity controls, manual discounts (with Supervisor PIN override), promo codes, and auto-applied BOGO / event promotions
  - Multi-tender & split payments: **Cash** (with dynamic quick-tender buttons & change calculation), **KHQR** (with live payment QR preview), **ABA PayWay**, **EMV Card Terminal (P2PE)** modal, **Gift Cards** (with balance lookup), and **Loyalty Points** redemption
  - **Offline-First Mode:** IndexedDB catalog caching & offline transaction queueing (`lib/offlineDb.ts`) with an auto-sync status bar (`OfflineSyncBar`) and conflict alerts
  - **Fast Cashier Switch:** Numeric PIN pad & Biometric/Passkey quick unlock (`FastSwitchModal`)
  - **Held Carts Drawer** & **Shift / Cash Drawer Modal** (open float, cash in/out, blind-close option, variance)
  - **Digital & Thermal Receipts:** 58mm / 80mm thermal print, auto-print, **Email & SMS** receipt dispatch, and **ESC/POS** raw print jobs
  - **Customer-Facing Display (`/customer-display`):** Live second-screen view synced via `BroadcastChannel` showing cart items, USD/KHR totals, KHQR code, and an interactive **E-Signature** canvas
- **Role-Based Dashboards & Back-Office Workspaces**
  - Dedicated layouts, sidebars, and dashboards for **Super Admin**, **Admin**, **Outlet Manager**, **Supervisor**, **Cashier**, **Inventory Clerk**, **Accountant**, and **Customer**
  - **Gamified Staff Performance Leaderboard** widget with rankings and achievement badges
  - Full CRUD + Excel/CSV import & export for **Products**, **Categories**, **Brands**, **Inventory** (balances, movements, expiry alerts, stock transfers), **Purchase Orders**, **Sales & Refunds**, **Shifts & Z-Reports**, **Financial Reports**, **Expenses**, **Promotions**, **Customers**, **Suppliers**, **Outlets**, **HRM & Staff**, **Users & RBAC Permission Matrix**, and **Audit Logs**
- **Dynamic Settings Workspace (`/admin/settings`, `/super_admin/settings`, `/outlet_manager/settings`)**
  - Collapsible Settings sub-sidebar organized into 7 live sections: **Business Profile**, **Currency & Tax**, **Payments**, **Receipts & Printer** (with real-time **Live Thermal Receipt Preview**), **POS & Shift Rules**, **Inventory & Loyalty**, and **Appearance** (EN/Khmer + theme & background presets)
  - Powered by `SettingsProvider` so changes take effect immediately across the entire app

---

## Tech Stack

- **Framework:** Next.js 16.3 (Turbopack, App Router) + React 19 + TypeScript 5
- **Styling & UI:** Tailwind CSS 4, Framer Motion, React Icons
- **Utilities:** `xlsx` (Excel/CSV import & export), IndexedDB (`lib/offlineDb.ts`), BroadcastChannel (Customer Display), Thermal Print (`lib/print.ts`)

---

## Getting Started

1. Make sure the backend API is running from [VibolSen/pos-backend](https://github.com/VibolSen/pos-backend) (default: `http://127.0.0.1:8000/api/v1`).

```bash
# 2. Clone the frontend repository
git clone https://github.com/VibolSen/pos-frontend.git
cd pos-frontend

# 3. Install dependencies & configure environment
npm install
cp .env.local.example .env.local

# 4. Run development server (http://localhost:3000)
npm run dev
```

### Environment Variables (`.env.local`)
```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
```

---

## Scripts

```bash
npm run dev    # Start local development server
npm run build  # Build production bundle & run TypeScript checks
npm run start  # Start production server
npm run lint   # Run ESLint
```

---

## Related Repository

- **Backend API (Laravel 13 + Sanctum + PHP 8.2+):** [https://github.com/VibolSen/pos-backend](https://github.com/VibolSen/pos-backend)
