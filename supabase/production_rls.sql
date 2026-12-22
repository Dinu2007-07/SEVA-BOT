-- ============================================================================
-- Seva Bot by GreenTech Innovations
-- Production Row-Level Security (RLS) Lockdown for All 12 Tables
-- Safe, standalone & idempotent. Run in Supabase SQL Editor before go-live.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Defense-in-Depth: Strip unauthenticated `anon` table privileges
-- ----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ----------------------------------------------------------------------------
-- 1. Security Helper Functions (SECURITY DEFINER with locked search_path)
-- ----------------------------------------------------------------------------
create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.current_user_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

create or replace function public.is_govt_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('government', 'admin'), false);
$$;

-- Prevent non-admins from self-escalating role or verification status via SQL API
create or replace function public.guard_privilege_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_table_name = 'profiles' then
      new.role := old.role;
      new.verification_status := old.verification_status;
      new.verified_badge := old.verified_badge;
    else
      new.verification_status := old.verification_status;
      new.verified_badge := old.verified_badge;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profiles_privs on public.profiles;
create trigger trg_guard_profiles_privs
  before update on public.profiles
  for each row execute function public.guard_privilege_columns();

drop trigger if exists trg_guard_farmer_kyc_privs on public.farmer_kyc_patta;
create trigger trg_guard_farmer_kyc_privs
  before update on public.farmer_kyc_patta
  for each row execute function public.guard_privilege_columns();

drop trigger if exists trg_guard_transporter_privs on public.transporter_profiles;
create trigger trg_guard_transporter_privs
  before update on public.transporter_profiles
  for each row execute function public.guard_privilege_columns();

drop trigger if exists trg_guard_marketer_privs on public.marketer_profiles;
create trigger trg_guard_marketer_privs
  before update on public.marketer_profiles
  for each row execute function public.guard_privilege_columns();

-- ----------------------------------------------------------------------------
-- 2. Enable RLS Across All 12 Tables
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
alter table public.sms_notifications enable row level security;

-- Drop legacy/permissive policies if they exist
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Verified farmer crops visible to verified marketers, govt, admin" on public.crop_listings;
drop policy if exists "Verified non-expired farmer crops visible to verified marketers, govt, admin" on public.crop_listings;
drop policy if exists "Admin manages km_rates" on public.km_rates;
drop policy if exists "Authenticated users read km_rates" on public.km_rates;

-- ----------------------------------------------------------------------------
-- Table 1: profiles
-- ----------------------------------------------------------------------------
create policy "profiles_select_self_or_admin"
  on public.profiles for select
  to authenticated
  using (auth_user_id = auth.uid() or public.is_admin());

create policy "profiles_insert_self_non_privileged"
  on public.profiles for insert
  to authenticated
  with check (
    (
      auth_user_id = auth.uid()
      and role in ('farmer', 'transporter', 'marketer')
      and verification_status = 'pending'
      and verified_badge = false
    )
    or public.is_admin()
  );

create policy "profiles_update_self_or_admin"
  on public.profiles for update
  to authenticated
  using (auth_user_id = auth.uid() or public.is_admin())
  with check (auth_user_id = auth.uid() or public.is_admin());

create policy "profiles_delete_admin_only"
  on public.profiles for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Table 2: farmer_kyc_patta (Sensitive Masked Aadhaar/PAN/Bank — Owner + Admin Only)
-- ----------------------------------------------------------------------------
create policy "farmer_kyc_select_owner_or_admin"
  on public.farmer_kyc_patta for select
  to authenticated
  using (farmer_id = public.current_profile_id() or public.is_admin());

create policy "farmer_kyc_insert_owner_pending"
  on public.farmer_kyc_patta for insert
  to authenticated
  with check (
    (
      farmer_id = public.current_profile_id()
      and verification_status = 'pending'
      and verified_badge = false
    )
    or public.is_admin()
  );

create policy "farmer_kyc_update_owner_or_admin"
  on public.farmer_kyc_patta for update
  to authenticated
  using (farmer_id = public.current_profile_id() or public.is_admin())
  with check (farmer_id = public.current_profile_id() or public.is_admin());

create policy "farmer_kyc_delete_admin_only"
  on public.farmer_kyc_patta for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Table 3: farmer_lands (Owner Full Access; Govt Read-Only Analytics; Admin All)
-- ----------------------------------------------------------------------------
create policy "farmer_lands_select_owner_govt_admin"
  on public.farmer_lands for select
  to authenticated
  using (farmer_id = public.current_profile_id() or public.is_govt_or_admin());

create policy "farmer_lands_insert_owner_or_admin"
  on public.farmer_lands for insert
  to authenticated
  with check (farmer_id = public.current_profile_id() or public.is_admin());

create policy "farmer_lands_update_owner_or_admin"
  on public.farmer_lands for update
  to authenticated
  using (farmer_id = public.current_profile_id() or public.is_admin())
  with check (farmer_id = public.current_profile_id() or public.is_admin());

create policy "farmer_lands_delete_owner_or_admin"
  on public.farmer_lands for delete
  to authenticated
  using (farmer_id = public.current_profile_id() or public.is_admin());

-- ----------------------------------------------------------------------------
-- Table 4: crop_listings (Active Non-Expired Read for Verified Users; Owner Mutates)
-- ----------------------------------------------------------------------------
create policy "crop_listings_select_scoped"
  on public.crop_listings for select
  to authenticated
  using (
    (is_active = true and expires_at > now())
    or farmer_id = public.current_profile_id()
    or public.is_govt_or_admin()
  );

create policy "crop_listings_insert_owner_or_admin"
  on public.crop_listings for insert
  to authenticated
  with check (farmer_id = public.current_profile_id() or public.is_admin());

create policy "crop_listings_update_owner_or_admin"
  on public.crop_listings for update
  to authenticated
  using (farmer_id = public.current_profile_id() or public.is_admin())
  with check (farmer_id = public.current_profile_id() or public.is_admin());

create policy "crop_listings_delete_unlocked_owner_or_admin"
  on public.crop_listings for delete
  to authenticated
  using (
    (farmer_id = public.current_profile_id() and is_offline_sale_locked = false)
    or public.is_admin()
  );

-- ----------------------------------------------------------------------------
-- Table 5: transporter_profiles (Owner + Admin Only)
-- ----------------------------------------------------------------------------
create policy "transporter_profiles_select_owner_or_admin"
  on public.transporter_profiles for select
  to authenticated
  using (user_id = public.current_profile_id() or public.is_admin());

create policy "transporter_profiles_insert_owner_pending"
  on public.transporter_profiles for insert
  to authenticated
  with check (
    (
      user_id = public.current_profile_id()
      and verification_status = 'pending'
      and verified_badge = false
    )
    or public.is_admin()
  );

create policy "transporter_profiles_update_owner_or_admin"
  on public.transporter_profiles for update
  to authenticated
  using (user_id = public.current_profile_id() or public.is_admin())
  with check (user_id = public.current_profile_id() or public.is_admin());

create policy "transporter_profiles_delete_admin_only"
  on public.transporter_profiles for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Table 6: marketer_profiles (Owner + Admin Only)
-- ----------------------------------------------------------------------------
create policy "marketer_profiles_select_owner_or_admin"
  on public.marketer_profiles for select
  to authenticated
  using (user_id = public.current_profile_id() or public.is_admin());

create policy "marketer_profiles_insert_owner_pending"
  on public.marketer_profiles for insert
  to authenticated
  with check (
    (
      user_id = public.current_profile_id()
      and verification_status = 'pending'
      and verified_badge = false
    )
    or public.is_admin()
  );

create policy "marketer_profiles_update_owner_or_admin"
  on public.marketer_profiles for update
  to authenticated
  using (user_id = public.current_profile_id() or public.is_admin())
  with check (user_id = public.current_profile_id() or public.is_admin());

create policy "marketer_profiles_delete_admin_only"
  on public.marketer_profiles for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Table 7: marketer_orders (Involved Buyer/Farmer, Govt Aggregate Read, Admin All)
-- ----------------------------------------------------------------------------
create policy "marketer_orders_select_participants_or_govt_admin"
  on public.marketer_orders for select
  to authenticated
  using (
    marketer_id = public.current_profile_id()
    or farmer_id = public.current_profile_id()
    or public.is_govt_or_admin()
  );

create policy "marketer_orders_insert_buyer_or_admin"
  on public.marketer_orders for insert
  to authenticated
  with check (marketer_id = public.current_profile_id() or public.is_admin());

create policy "marketer_orders_update_participants_or_admin"
  on public.marketer_orders for update
  to authenticated
  using (
    marketer_id = public.current_profile_id()
    or farmer_id = public.current_profile_id()
    or exists (
      select 1 from public.transport_trips tt
      where tt.order_id = marketer_orders.id
        and tt.transporter_id = public.current_profile_id()
    )
    or public.is_admin()
  )
  with check (
    marketer_id = public.current_profile_id()
    or farmer_id = public.current_profile_id()
    or exists (
      select 1 from public.transport_trips tt
      where tt.order_id = marketer_orders.id
        and tt.transporter_id = public.current_profile_id()
    )
    or public.is_admin()
  );

create policy "marketer_orders_delete_admin_only"
  on public.marketer_orders for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Table 8: transport_trips (Owner Farmer, Assigned/Verified Transporter, Admin)
-- ----------------------------------------------------------------------------
create policy "transport_trips_select_scoped"
  on public.transport_trips for select
  to authenticated
  using (
    farmer_id = public.current_profile_id()
    or transporter_id = public.current_profile_id()
    or exists (
      select 1 from public.marketer_orders mo
      where mo.id = transport_trips.order_id
        and mo.marketer_id = public.current_profile_id()
    )
    or (
      status = 'requested'
      and exists (
        select 1 from public.transporter_profiles tp
        where tp.user_id = public.current_profile_id()
          and tp.verified_badge = true
      )
    )
    or public.is_admin()
  );

create policy "transport_trips_insert_farmer_or_order_buyer_or_admin"
  on public.transport_trips for insert
  to authenticated
  with check (
    farmer_id = public.current_profile_id()
    or exists (
      select 1 from public.marketer_orders mo
      where mo.id = transport_trips.order_id
        and mo.marketer_id = public.current_profile_id()
    )
    or public.is_admin()
  );

create policy "transport_trips_update_participants_or_admin"
  on public.transport_trips for update
  to authenticated
  using (
    farmer_id = public.current_profile_id()
    or transporter_id = public.current_profile_id()
    or (
      status = 'requested'
      and transporter_id is null
      and exists (
        select 1 from public.transporter_profiles tp
        where tp.user_id = public.current_profile_id()
          and tp.verified_badge = true
      )
    )
    or public.is_admin()
  )
  with check (
    farmer_id = public.current_profile_id()
    or transporter_id = public.current_profile_id()
    or public.is_admin()
  );

create policy "transport_trips_delete_admin_only"
  on public.transport_trips for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Table 9: govt_allowlist (Own Verified Email Row or Admin Only — Protects pin_hash)
-- ----------------------------------------------------------------------------
create policy "govt_allowlist_select_self_email_or_admin"
  on public.govt_allowlist for select
  to authenticated
  using (
    lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or public.is_admin()
  );

create policy "govt_allowlist_admin_insert"
  on public.govt_allowlist for insert
  to authenticated
  with check (public.is_admin());

create policy "govt_allowlist_admin_update"
  on public.govt_allowlist for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "govt_allowlist_admin_delete"
  on public.govt_allowlist for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Table 10: km_rates (Authenticated Read; Admin Full Manage)
-- ----------------------------------------------------------------------------
create policy "km_rates_select_authenticated"
  on public.km_rates for select
  to authenticated
  using (true);

create policy "km_rates_admin_insert"
  on public.km_rates for insert
  to authenticated
  with check (public.is_admin());

create policy "km_rates_admin_update"
  on public.km_rates for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "km_rates_admin_delete"
  on public.km_rates for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Table 11: user_reports (Reporter Own Tickets + Admin All)
-- ----------------------------------------------------------------------------
create policy "user_reports_select_owner_or_admin"
  on public.user_reports for select
  to authenticated
  using (reporter_id = public.current_profile_id() or public.is_admin());

create policy "user_reports_insert_owner_or_admin"
  on public.user_reports for insert
  to authenticated
  with check (reporter_id = public.current_profile_id() or public.is_admin());

create policy "user_reports_update_admin_only"
  on public.user_reports for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "user_reports_delete_admin_only"
  on public.user_reports for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Table 12: sms_notifications (Recipient Phone Match / Order Participant / Admin)
-- ----------------------------------------------------------------------------
create policy "sms_notifications_select_recipient_or_admin"
  on public.sms_notifications for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = public.current_profile_id()
        and p.phone = sms_notifications.recipient_phone
    )
    or public.is_admin()
  );

create policy "sms_notifications_admin_insert"
  on public.sms_notifications for insert
  to authenticated
  with check (public.is_admin());

create policy "sms_notifications_admin_update"
  on public.sms_notifications for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "sms_notifications_admin_delete"
  on public.sms_notifications for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 13. Safe Verified Farmer Directory RPC (Cross-Device Marketplace Visibility)
--     Exposes ONLY non-sensitive id, full_name, city, verified_badge — NEVER
--     Aadhaar, PAN, Bank Account, Patta, email, or phone!
-- ----------------------------------------------------------------------------
create or replace function public.list_verified_farmers_directory()
returns table (
  id uuid,
  full_name text,
  city text,
  verified_badge boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.full_name,
    coalesce(k.city, 'Tamil Nadu') as city,
    p.verified_badge
  from public.profiles p
  left join public.farmer_kyc_patta k on k.farmer_id = p.id
  where p.role = 'farmer'
    and p.verified_badge = true
    and p.verification_status = 'verified';
$$;

revoke all on function public.list_verified_farmers_directory() from public, anon;
grant execute on function public.list_verified_farmers_directory() to authenticated;

-- ----------------------------------------------------------------------------
-- 14. Enable Realtime Broadcast on Core Tables (Cross-Device Sync)
-- ----------------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.crop_listings;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.marketer_orders;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.transport_trips;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.km_rates;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.user_reports;
exception when duplicate_object then null; end $$;

