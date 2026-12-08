# Seva Bot — Product Requirements Document (PRD)
**Organization:** GreenTech Innovations  
**Type:** Mobile-First Progressive Web App (PWA)  
**Languages (App-Wide):** Tamil (`ta`), English (`en`), Hindi (`hi`)  
**Payment Rule:** Online Payment Only (UPI / Card / NetBanking via Razorpay)  

## Tech Stack
- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, next-intl / custom i18n (Tamil, English, Hindi)
- **Backend & DB:** Supabase (PostgreSQL, Auth, Storage, Row-Level Security)
- **AI & Voice:** Gemini API (AI Advisory + Follow-up Chat) + Web Speech API (Voice Input Mic & Audio Listen Playback)
- **Payments:** Razorpay (Test Mode for MVP)

---

## 1. Farmer Dashboard (Ultra-Simple, Big-Icon, Voice-First UI)
- **UX Rule:** Extreme simplicity for farmer adoption—large touch buttons, clear icons, 1–2 word labels, minimal clutter.
- **Auth:**
  - **New Sign-Up (2-Step Form):**
    - Form 1: Phone Number, Aadhaar Number, Get OTP & Verify.
    - Form 2: PAN Number, Bank Account Number, Account Holder Name, Bank Name, Bank Branch, City, State, Country, Patta Details.
    - Enters **6–12 hour Pending Verification** screen; features stay locked until **Verified Farmer Badge** is granted by Admin.
  - **Returning Login:** Phone Number + OTP only.
- **Main UI (4 Bottom Tabs):**
  1. **Home:**
     - Profile Card: Photo, Name, Phone, Verified Farmer Badge, Total Land (Acres/Cents) + **Land Currently in Use** (editable; feeds AI).
     - Daily Market Price Card (below Profile): Auto-matched to filled land/crops.
     - Sell Crop Card: Crop/Vegetable, Available Quantity, Expected Price, and **"Transport Available? (Yes/No)"** toggle.
     - Marketer Transport Requests Card: Accept incoming transport request and **increase/update product value (price)** to unlock Marketer payment.
  2. **AI Help:**
     - Crop Recommendation (**FREE**), Market Analysis & Weather Intelligence (**PAID**), Profit Optimization (**PAID**).
     - Interactive Follow-up **Chat**, **Voice (Mic)** input, and **Listen (Audio)** playback on every answer card.
  3. **Transport:** Uber/Ola-style Pickup & Drop booking with automatic KM-wise fare estimate & live trip tracking.
  4. **Settings:** Language switcher (`Tamil | English | Hindi`), Notifications, Subscription, Logout.

## 2. Government Dashboard (Unified Executive UI)
- **Auth:** Official Govt Email ID (`.gov.in` / `.nic.in`) + Email OTP (first sign-in / new device) + **4-digit Security PIN** (with brute-force lock). No public sign-up.
- **Unified UI Rule:** Every official (FPO, Collector, IAS/IPS, CM) sees the exact same UI and complete dataset.
- **Modules:** Total Registered Farmers, Total Land vs. Agricultural Land in Use, District-wise filter & analytics, High-Demand Crops vs. Overproduction Red Alerts, Least Cultivated Lands report.

## 3. Transporters Dashboard (Uber / Ola Logistics UI)
- **Auth & Safety:** Sign-Up with Phone + OTP, Driving License, Vehicle RC, Vehicle Type/Capacity, Insurance, Bank/UPI -> Admin approves (**Verified Transporter Badge**). Returning Login: Phone + OTP.
- **UI:** Online/Offline toggle, live trip requests (Pickup -> Drop, Crop & Weight, KM distance, Admin-standard KM-wise fare), Active Trip stepper (`Arriving -> 4-digit Farmer Pickup OTP -> In Transit -> Delivered`), live **SOS Safety Button**, Online Payment Only wallet & Earnings history.

## 4. Marketers Dashboard (Common, Simple & Secure Procurement UI)
- **Auth:** Common Sign-Up for all buyer types (Maligai Kadai, Supermarket, Hotel/Restaurant, Hostel, Contractor, Wholesale, Other) — Name/Business Name, Buyer Category, Phone + OTP, Aadhaar/PAN, Delivery Address, optional GST/Trade License -> Admin approves (**Verified Marketer Badge**). Returning Login: Phone + OTP.
- **3-Step Order Flow:**
  1. **Click Order:** Browse Verified Farmer crops (Crop, Available Quantity, Farmer-Set Price, District, "Transport Available" tag) and choose quantity.
  2. **Choose Transport:** If Farmer marked "Transport Available", skip to Step 3. Otherwise, book Seva Bot Transporter (KM price) OR **Send Transport Request to Farmer** (order stays **`Pending`** and **Step 3 Payment is locked** until Farmer accepts and updates product price).
  3. **Confirm Order + Online Payment** -> Live Order Tracking.

## 5. Admin Dashboard (Uncomplicated Control Tower)
- **Auth:** Super-Admin Email/ID + Password + Security PIN (no public sign-up).
- **3-Tab UI + Full Cross-Dashboard Permission:**
  1. **Verification Requests (Default):** Filter tabs (`Farmers 6–12 hr | Transporters | Marketers | Govt Emails`) with `Verify & Give Badge` / `Reject` actions.
  2. **KM Rates & Payments:** Vehicle-wise KM rate settings, Farmer Paid AI plans, Online Payment & payout logs.
  3. **Safety, Reports & All-Dashboard Access:** Live SOS & Overproduction alerts, User Reports with **1-Click Call (Phone)** and **Direct Email** buttons + `Mark Resolved`, plus full read/override access across all 4 other dashboards.