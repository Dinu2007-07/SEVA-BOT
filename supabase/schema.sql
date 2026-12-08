-- ============================================================================
-- Seva Bot by GreenTech Innovations
-- PostgreSQL / Supabase Database Schema (Step 2)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
do $$ begin
  create type user_role as enum ('farmer', 'government', 'transporter', 'marketer', 'admin');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type app_language as enum ('en', 'ta', 'hi');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type verification_status as enum ('pending', 'verified', 'rejected');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type buyer_category as enum (
    'maligai_kadai',
    'supermarket',
    'hotel_restaurant',
    'hostel',
    'contractor',
    'wholesale',
    'other'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type marketer_order_status as enum (
    'pending_farmer_price',
    'ready_for_payment',
    'paid',
    'in_transit',
    'delivered'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type trip_status as enum (
    'requested',
    'arriving',
    'picked_up',
    'in_transit',
    'delivered',
    'cancelled'
  );
exception when duplicate_object then null;
end $$;

-- ----------------------------------------------------------------------------
-- 1. Core Users / Profiles
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  role user_role not null,
  full_name text not null,
  phone text unique,
  email text unique,
  language app_language not null default 'en',
  avatar_url text,
  verification_status verification_status not null default 'pending',
  verified_badge boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_phone on public.profiles (phone);
create index if not exists idx_profiles_email on public.profiles (email);

-- ----------------------------------------------------------------------------
-- 2. Farmer KYC & Patta Verification (6-12 hr Admin Approval)
-- ----------------------------------------------------------------------------
create table if not exists public.farmer_kyc_patta (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null unique references public.profiles(id) on delete cascade,
  aadhaar_number text not null unique,
  pan_number text not null,
  bank_account_number text not null,
  account_holder_name text not null,
  bank_name text not null,
  bank_branch text not null,
  city text not null,
  state text not null,
  country text not null default 'India',
  patta_details text not null,
  verification_status verification_status not null default 'pending',
  verified_badge boolean not null default false,
  submitted_at timestamptz not null default now(),
  verified_at timestamptz,
  verified_by uuid references public.profiles(id),
  rejection_reason text
);

create index if not exists idx_farmer_kyc_status on public.farmer_kyc_patta (verification_status);

-- ----------------------------------------------------------------------------
-- 3. Farmer Lands (Total Acres/Cents + Editable Land in Use for AI & Govt)
-- ----------------------------------------------------------------------------
create table if not exists public.farmer_lands (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  total_acres numeric(10, 2) not null check (total_acres >= 0),
  cents numeric(10, 2) not null default 0 check (cents >= 0 and cents < 100),
  land_in_use numeric(10, 2) not null default 0 check (land_in_use >= 0),
  district text not null,
  village text,
  primary_crops text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create index if not exists idx_farmer_lands_farmer on public.farmer_lands (farmer_id);
create index if not exists idx_farmer_lands_district on public.farmer_lands (district);

-- ----------------------------------------------------------------------------
-- 4. Farmer Crop Listings (Sell Crop Card)
-- ----------------------------------------------------------------------------
create table if not exists public.crop_listings (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  crop_name text not null,
  available_quantity_kg numeric(12, 2) not null check (available_quantity_kg >= 0),
  expected_price_per_kg numeric(10, 2) not null check (expected_price_per_kg > 0),
  district text not null,
  transport_available boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_crop_listings_farmer on public.crop_listings (farmer_id);
create index if not exists idx_crop_listings_district on public.crop_listings (district);

-- ----------------------------------------------------------------------------
-- 5. Transporter Profiles
-- ----------------------------------------------------------------------------
create table if not exists public.transporter_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  driving_license text not null,
  vehicle_rc text not null,
  vehicle_type text not null,
  vehicle_capacity_kg numeric(10, 2) not null check (vehicle_capacity_kg > 0),
  insurance_number text not null,
  bank_or_upi text not null,
  is_online boolean not null default false,
  verification_status verification_status not null default 'pending',
  verified_badge boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 6. Marketer Profiles
-- ----------------------------------------------------------------------------
create table if not exists public.marketer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  business_name text not null,
  buyer_category buyer_category not null,
  aadhaar_or_pan text not null,
  delivery_address text not null,
  gst_or_trade_license text,
  verification_status verification_status not null default 'pending',
  verified_badge boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 7. Marketer Orders (3-Step Procurement + Farmer Price Lock Flow)
-- ----------------------------------------------------------------------------
create table if not exists public.marketer_orders (
  id uuid primary key default gen_random_uuid(),
  marketer_id uuid not null references public.profiles(id) on delete restrict,
  farmer_id uuid not null references public.profiles(id) on delete restrict,
  crop_listing_id uuid not null references public.crop_listings(id) on delete restrict,
  crop_name text not null,
  quantity_kg numeric(12, 2) not null check (quantity_kg > 0),
  agreed_price_per_kg numeric(10, 2) not null check (agreed_price_per_kg > 0),
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  transport_mode text not null check (transport_mode in ('farmer_provided', 'sevabot_transporter', 'farmer_requested')),
  status marketer_order_status not null default 'pending_farmer_price',
  razorpay_order_id text,
  razorpay_payment_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_marketer_orders_marketer on public.marketer_orders (marketer_id);
create index if not exists idx_marketer_orders_farmer on public.marketer_orders (farmer_id);
create index if not exists idx_marketer_orders_status on public.marketer_orders (status);

-- ----------------------------------------------------------------------------
-- 8. Transport Trips (Pickup OTP, KM Distance, Fare, Live SOS)
-- ----------------------------------------------------------------------------
create table if not exists public.transport_trips (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.marketer_orders(id) on delete set null,
  farmer_id uuid not null references public.profiles(id) on delete restrict,
  transporter_id uuid references public.profiles(id) on delete set null,
  pickup_location text not null,
  drop_location text not null,
  crop_name text not null,
  weight_kg numeric(10, 2) not null check (weight_kg > 0),
  km_distance numeric(8, 2) not null check (km_distance >= 0),
  fare numeric(10, 2) not null check (fare >= 0),
  pickup_otp char(4) not null,
  status trip_status not null default 'requested',
  sos_alert boolean not null default false,
  sos_triggered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_transport_trips_transporter on public.transport_trips (transporter_id);
create index if not exists idx_transport_trips_sos on public.transport_trips (sos_alert) where sos_alert = true;

-- ----------------------------------------------------------------------------
-- 9. Government Allowlist (.gov.in / .nic.in + Email OTP + 4-Digit PIN)
-- ----------------------------------------------------------------------------
create table if not exists public.govt_allowlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email ~* '\.(gov|nic)\.in$'),
  official_name text not null,
  designation text not null,
  district text,
  pin_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  trusted_device_ids text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 10. Admin Vehicle-Wise KM Rates
-- ----------------------------------------------------------------------------
create table if not exists public.km_rates (
  id uuid primary key default gen_random_uuid(),
  vehicle_type text not null unique,
  capacity_label text not null,
  base_fare numeric(10, 2) not null check (base_fare >= 0),
  rate_per_km numeric(10, 2) not null check (rate_per_km > 0),
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 11. User Reports & Safety / Overproduction Escalations
-- ----------------------------------------------------------------------------
create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  reporter_role user_role not null,
  reporter_phone text,
  reporter_email text,
  title text not null,
  description text not null,
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_by uuid references public.profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Row-Level Security (RLS) Baseline
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.farmer_kyc_patta enable row level security;
alter table public.farmer_lands enable row level security;
alter table public.crop_listings enable row level security;
alter table public.transporter_profiles enable row level security;
alter table public.marketer_profiles enable row level security;
alter table public.marketer_orders enable row level security;
alter table public.transport_trips enable row level security;
alter table public.govt_allowlist enable row level security;
alter table public.km_rates enable row level security;
alter table public.user_reports enable row level security;

-- Helper function for checking current user role
create or replace function public.current_user_role()
returns user_role
language sql
stable
security definer
as $$
  select role from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

-- Example RLS policies (Admin full access + user self access)
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = auth_user_id or public.current_user_role() = 'admin');

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = auth_user_id or public.current_user_role() = 'admin');

create policy "Verified farmer crops visible to verified marketers, govt, admin"
  on public.crop_listings for select
  using (
    is_active = true
    or public.current_user_role() in ('admin', 'government')
    or farmer_id in (select id from public.profiles where auth_user_id = auth.uid())
  );

create policy "Admin manages km_rates"
  on public.km_rates for all
  using (public.current_user_role() = 'admin');

create policy "Authenticated users read km_rates"
  on public.km_rates for select
  using (auth.uid() is not null);
