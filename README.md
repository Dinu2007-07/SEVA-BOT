# Seva Bot — GreenTech Innovations

A multilingual (`English`, `தமிழ்`, `हिन्दी`) agri-tech Progressive Web App (PWA) connecting **Farmers**, **Government Officials**, **Transporters**, **Marketers**, and **Super-Admin** on one shared workflow platform.

---

## Role Dashboards

- **Landing / Role Selector (`/`)**: Language switcher (`EN` / `தமிழ்` / `हिन्दी`) and entry cards for all 5 roles.
- **Farmer (`/farmer`)**: 2-step KYC & Patta Sign-Up (locked until Admin verifies with Verified Farmer Badge), Land Details editor, matched Daily Mandi Prices, `Sell Crop` (with `Transport Available` toggle), Marketer Transport Request price approval, AI Crop & Voice Advisor (`SpeechRecognition` + `speechSynthesis`), Live 4-digit Pickup OTP transport tracking, and Settings / Report an Issue.
- **Government (`/government`)**: Official `.gov.in` / `.nic.in` Email OTP + 4-digit Security PIN login leading to a single unified executive dashboard — Registered Farmers, Total vs. Active Agricultural Land, Least Cultivated Land %, District filters, High-Demand Crops vs. Overproduction Alerts, and MSP / Crop Advisories.
- **Transporters (`/transporters`)**: KYC verification (License, RC, Vehicle Type, Insurance), Online/Offline toggle, Live Pickup/Drop requests with Admin KM-rate fares, 4-digit Farmer Pickup OTP trip verification, live SOS Safety trigger, and Online Payment Only earnings summary.
- **Marketers (`/marketers`)**: Buyer KYC verification, Live Crop Marketplace synced with Farmer listings, `Buy / Book` or `Send Transport Request` (`pending_farmer_price` payment lock until Farmer confirms price), Online Payment unlock (UPI / Card / NetBanking), and Live Order & Trip Tracking.
- **Admin (`/admin`)**: Super-Admin governance across Verification Requests (Farmers, Transporters, Marketers, Govt `.gov.in`/`.nic.in` Email Allowlist), Vehicle KM Rates & Online Payment Logs, Live SOS Alerts, and User Issue Reports (`Call`, `Email`, `Mark Resolved`).

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, TypeScript)
- **UI**: React 19, Tailwind CSS v4, Lucide React
- **i18n**: JSON translation bundles (`src/messages/en.json`, `ta.json`, `hi.json`)
- **Data Layer**: `supabase/schema.sql` (PostgreSQL schema) + shared reactive browser store (`src/lib/store.tsx` backed by `localStorage` for instant zero-config local & demo usage)

---

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local` and fill in your keys (optional for local demo mode, which uses the built-in seeded store):

   ```bash
   cp .env.example .env.local
   ```

   Variables in `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
   - `RAZORPAY_KEY_ID`

3. **Run the development server**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`.

4. **Quality checks & production build**

   ```bash
   npx tsc --noEmit
   npm run lint
   npm run build
   ```

---

## Seeded Demo Credentials

- **Demo OTP (Farmer / Transporters / Marketers / Govt)**: `123456`
- **Farmer**: `9876543210` (Verified) · `9876543211` (Pending KYC)
- **Government**: `collector@tn.gov.in` (PIN `1234`) · `fpo.officer@nic.in` (PIN `4321`)
- **Transporters**: `9876500001` (Verified) · `9876500002` (Pending KYC)
- **Marketers**: `9876511111` (Verified) · `9876511112` (Pending KYC)
- **Admin**: `admin@greentech.in` / `SevaAdmin@2026` / PIN `9999`

---

## Database Setup (Supabase)

To connect a live PostgreSQL instance, run the schema in `supabase/schema.sql` inside your Supabase SQL Editor. It provisions `profiles`, `farmer_kyc_patta`, `farmer_lands`, `crop_listings`, `marketer_orders`, `transport_trips`, `govt_allowlist`, `km_rates`, and `user_reports`.

---

## Deploying to Vercel

1. Push this repository to GitHub / GitLab / Bitbucket.
2. In the [Vercel Dashboard](https://vercel.com/new), import the repository (Framework Preset: **Next.js**).
3. Add the environment variables from `.env.example` under **Project Settings → Environment Variables**.
4. Click **Deploy** (build command: `npm run build`, output: default Next.js `.next`).
