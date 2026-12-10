# POS System Management — Frontend (`pos-frontend`)

Modern, role-based **Point of Sale (POS) Terminal & Retail Back-Office Web Application** built with **Next.js 16 (App Router)**, **React 19**, **TypeScript 5**, and **Tailwind CSS 4**, with full **English / Khmer (`EN` / `ខ្មែរ`)** localization and **USD / KHR** dual-currency support.

> **Backend API Repository:** [VibolSen/pos-backend](https://github.com/VibolSen/pos-backend)

---

## Key Features

- **POS Register Terminal (`/pos`)**
  - **2-Stage Real-World Checkout Flow:** Spacious cart sidebar (Stage 1) + light/dark-themed **Checkout & Payment Modal** (Stage 2)
  - Fast catalog search, category pills, barcode/SKU scanning, customizable **Favorites**, and **Drag-and-Drop Tile Grid Customization** persisted per user
  - **Dynamic Multi-Unit Packaging (UOM):** 1-tap packaging buttons on product cards (`កំប៉ុង / យួរ / កេះ`) and inline unit switcher on cart lines
  - **Practice / Training Mode:** Toggleable sandbox mode issuing watermarked `TRAIN-` receipts without mutating stock or revenue
  - **Restaurant / F&B Controls:** `Dine-in / Takeaway / Delivery` order types, table selector, dine-in service charge %, **Fire to KDS**, and **Split Bill by Item**
  - Interactive cart with quantity controls, manual discounts (with **Discount Reason** & Supervisor PIN / **Remote QR** approval), promo codes, and auto-applied BOGO / event promotions
  - Multi-tender & split payments: **Cash** (with dynamic quick-tender buttons & change calculation), **KHQR** (with live payment QR preview), **ABA PayWay**, **EMV Card Terminal (P2PE)** modal, **Gift Cards** (with balance lookup), and **Loyalty Points** redemption
  - **Offline-First Mode:** IndexedDB catalog caching & offline transaction queueing (`lib/offlineDb.ts`) with an auto-sync status bar (`OfflineSyncBar`) and conflict alerts
  - **Fast Cashier Switch:** Numeric PIN pad & Biometric/Passkey quick unlock (`FastSwitchModal`) with password/PIN visibility toggles
  - **Held Carts Drawer** & **Shift / Cash Drawer Modal** (open float, cash in/out, blind-close option, variance alerts)
  - **Digital & Thermal Receipts:** 58mm / 80mm thermal print with Cambodia GDT sequential Tax Invoice number & VAT TIN, auto-print, **Email & SMS** receipt dispatch, and **ESC/POS** raw print jobs
  - **Customer-Facing Display (`/customer-display`):** Live second-screen view synced via `BroadcastChannel` showing cart items, USD/KHR totals, KHQR code, and an interactive **E-Signature** canvas
- **Restaurant Floor Plan & Kitchen Display (`/admin/tables`, `/kds`)**
  - Visual table floor plan with status controls (`open`, `occupied`, `waiting_bill`, `cleaning`), table transfers, and menu modifiers management
  - Auto-refreshing **Kitchen Display System (KDS)** at `/kds` with `Start Preparing → Mark Ready → Served` workflow
- **Role-Based Dashboards, Detail Pages & Back-Office Workspaces**
  - Dedicated layouts, sidebars (dynamically filtered by enabled modules), and dashboards for **Super Admin**, **Admin**, **Outlet Manager**, **Supervisor**, **Cashier**, **Inventory Clerk**, **Accountant**, and **Customer**
  - Role-scoped **`/[id]` Entity Detail Pages** for Customers, Suppliers, Employees, Users, Outlets, and Products + **Global Loading Bar** (`GlobalLoadingBar.tsx` + `app/loading.tsx`)
  - **Cash Variance Alert Banners** on Shifts, **Staff Reason-Code Analytics** on Financial Reports, **Customer Marketing Opt-In** capture, **HRM ↔ POS Users** link + Payroll posting, and **Remote QR Approval** page (`/approve/[token]`)
  - **Gamified Staff Performance Leaderboard** widget with rankings and achievement badges
  - Full CRUD + Excel/CSV import & export for **Products**, **Categories**, **Brands**, **Inventory** (balances, movements, batches, UOM units, expiry alerts, stock transfers), **Purchase Orders**, **Sales & Refunds**, **Shifts & Z-Reports**, **Financial Reports**, **Expenses**, **Promotions**, **Gift Cards**, **Customers**, **Suppliers**, **Outlets**, **HRM & Staff**, **Users & RBAC Permission Matrix**, and **Audit Logs**
- **Dynamic Settings Workspace (`/admin/settings`, `/super_admin/settings`, `/outlet_manager/settings`)**
  - Collapsible Settings sub-sidebar organized into 9 live sections: **Business Profile**, **Currency & Tax**, **Payments**, **Receipts & Printer** (with real-time **Live Thermal Receipt Preview**), **POS & Shift Rules** (including variance alert threshold & service charge %), **Inventory & Loyalty**, **Modules & Franchise** (plan tier, module toggles, franchise royalty consolidation), **ERP & E-Commerce** (QuickBooks/Xero/SAP GL CSV export & Shopify/WooCommerce sync + logs), and **Appearance** (EN/Khmer + theme & background presets)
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
