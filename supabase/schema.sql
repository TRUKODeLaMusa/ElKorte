-- ============================================================================
-- EL KORTE — Esquema PostgreSQL (Supabase Free Tier / Zero-Cost Stack)
-- Multi-tenant + Prevención física de dobles reservas + Zona America/Caracas
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Enums
DO $$ BEGIN
  CREATE TYPE tenant_plan AS ENUM ('INDEPENDIENTE', 'BARBERIA', 'MULTI_SEDE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tenant_status AS ENUM ('TRIAL', 'ACTIVE', 'GRACE_PERIOD', 'SUSPENDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE barber_role AS ENUM ('OWNER', 'BARBER', 'SUPER_ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE appointment_status AS ENUM (
    'HOLD',
    'PENDING',
    'CONFIRMED',
    'IN_CHAIR',
    'COMPLETED',
    'NO_SHOW',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. Tenants (Barberías / Independientes / Multi-Sede)
CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT DEFAULT 'Más que un corte, es tu terapia.',
  city TEXT DEFAULT 'Caracas',
  whatsapp_admin TEXT,
  logo_url TEXT,
  banner_url TEXT,
  plan tenant_plan NOT NULL DEFAULT 'INDEPENDIENTE',
  status tenant_status NOT NULL DEFAULT 'TRIAL',
  wa_quota_limit INTEGER NOT NULL DEFAULT 150,
  wa_quota_used INTEGER NOT NULL DEFAULT 0,
  reminder_offset_hours INTEGER NOT NULL DEFAULT 3 CHECK (reminder_offset_hours IN (3, 24)),
  cancel_window_hours INTEGER NOT NULL DEFAULT 6 CHECK (cancel_window_hours >= 0),
  exchange_rate_bcv NUMERIC(12, 2) NOT NULL DEFAULT 64.50,
  delay_minutes INTEGER NOT NULL DEFAULT 0 CHECK (delay_minutes >= 0),
  emergency_mode BOOLEAN NOT NULL DEFAULT FALSE,
  emergency_scenario TEXT CHECK (emergency_scenario IN ('POWER_OUTAGE', 'DELAY', 'CLOSED_TODAY')),
  emergency_message TEXT,
  pago_movil_json JSONB NOT NULL DEFAULT '{"bank":"","idNumber":"","phone":"","holderName":""}'::jsonb,
  loyalty_config_json JSONB NOT NULL DEFAULT '{
    "enabled": true,
    "stampsRequired": 6,
    "rewardType": "PERCENT",
    "rewardValue": 50,
    "referralEnabled": true,
    "referralRewardUsd": 2,
    "referredWelcomeUsd": 1
  }'::jsonb,
  trial_ends_at TIMESTAMPTZ,
  paid_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Branches (Sedes)
CREATE TABLE IF NOT EXISTS branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  maps_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_branches_tenant ON branches(tenant_id);

-- 3. Barbers (Staff autenticado por Google OAuth)
CREATE TABLE IF NOT EXISTS barbers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
  auth_user_id UUID UNIQUE,
  email_google TEXT NOT NULL UNIQUE,
  role barber_role NOT NULL DEFAULT 'BARBER',
  name TEXT NOT NULL,
  phone_wa TEXT NOT NULL,
  specialty TEXT DEFAULT 'Fade & Barba',
  avatar_url TEXT,
  schedule_json JSONB NOT NULL DEFAULT '{
    "mon": [["09:00","13:00"],["14:00","21:30"]],
    "tue": [["09:00","13:00"],["14:00","21:30"]],
    "wed": [["09:00","13:00"],["14:00","21:30"]],
    "thu": [["09:00","13:00"],["14:00","21:30"]],
    "fri": [["09:00","13:00"],["14:00","22:00"]],
    "sat": [["09:00","13:00"],["14:00","22:00"]],
    "sun": [["10:00","18:00"]]
  }'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_barbers_tenant ON barbers(tenant_id);

-- 4. Services (Catálogo de servicios: por barbería o personalizado por barbero)
CREATE TABLE IF NOT EXISTS services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  barber_id UUID REFERENCES barbers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  buffer_min INTEGER NOT NULL DEFAULT 5 CHECK (buffer_min >= 0),
  price_usd_ref NUMERIC(10, 2) NOT NULL CHECK (price_usd_ref >= 0),
  default_cycle_days INTEGER NOT NULL DEFAULT 21 CHECK (default_cycle_days IN (7, 15, 21, 30)),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_services_tenant ON services(tenant_id);
CREATE INDEX IF NOT EXISTS idx_services_barber ON services(barber_id);

-- 5. Clients (Sin UNIQUE solo por teléfono para permitir citas familiares)
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone_wa TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_trusted BOOLEAN NOT NULL DEFAULT FALSE,
  short_token TEXT NOT NULL UNIQUE,
  cut_tags TEXT[] NOT NULL DEFAULT '{}',
  cut_notes TEXT,
  ref_photo_webp_url TEXT,
  cycle_days INTEGER NOT NULL DEFAULT 21 CHECK (cycle_days IN (7, 15, 21, 30)),
  last_cut_at TIMESTAMPTZ,
  reminder_snoozed_until TIMESTAMPTZ,
  no_show_count INTEGER NOT NULL DEFAULT 0,
  referral_code TEXT,
  referred_by_client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  referral_reward_granted BOOLEAN NOT NULL DEFAULT FALSE,
  loyalty_stamps INTEGER NOT NULL DEFAULT 0 CHECK (loyalty_stamps >= 0),
  loyalty_rewards_claimed INTEGER NOT NULL DEFAULT 0 CHECK (loyalty_rewards_claimed >= 0),
  referral_credit_usd NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (referral_credit_usd >= 0),
  referrals_count INTEGER NOT NULL DEFAULT 0 CHECK (referrals_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_clients_tenant_referral UNIQUE (tenant_id, referral_code)
);

CREATE INDEX IF NOT EXISTS idx_clients_tenant_phone ON clients(tenant_id, phone_wa);

-- 6. OTP Verifications (WhatsApp OTP 6 dígitos)
CREATE TABLE IF NOT EXISTS otp_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_wa TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_otp_phone_active ON otp_verifications(phone_wa, expires_at DESC);

-- 7. Appointments (Motor transaccional anti-colisión)
CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  barber_id UUID NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  service_id UUID REFERENCES services(id) ON DELETE SET NULL,
  booked_for_name TEXT NOT NULL,
  phone_wa TEXT,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  status appointment_status NOT NULL DEFAULT 'HOLD',
  hold_expires_at TIMESTAMPTZ,
  payment_method TEXT, -- 'PAGO_MOVIL' | 'ZELLE' | 'BINANCE' | 'EFECTIVO_USD' | 'EFECTIVO_BS' | 'PUNTO'
  amount_usd_ref NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount_usd NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount_reason TEXT CHECK (discount_reason IN ('LOYALTY', 'REFERRAL')),
  referral_code_used TEXT,
  currency_paid TEXT, -- 'USD' | 'VES'
  amount_paid_raw NUMERIC(14, 2),
  exchange_rate_snapshot NUMERIC(12, 2),
  reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  short_token TEXT NOT NULL UNIQUE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_valid_interval CHECK (end_at > start_at)
);

-- Constraint físico que impide dobles reservas para el mismo barbero
ALTER TABLE appointments
  DROP CONSTRAINT IF EXISTS no_overlapping_appointments;

ALTER TABLE appointments
  ADD CONSTRAINT no_overlapping_appointments
  EXCLUDE USING gist (
    barber_id WITH =,
    tstzrange(start_at, end_at) WITH &&
  )
  WHERE (status IN ('HOLD', 'PENDING', 'CONFIRMED', 'IN_CHAIR'));

CREATE INDEX IF NOT EXISTS idx_appointments_tenant_start ON appointments(tenant_id, start_at);
CREATE INDEX IF NOT EXISTS idx_appointments_barber_start ON appointments(barber_id, start_at);
CREATE INDEX IF NOT EXISTS idx_appointments_hold_expiry ON appointments(hold_expires_at) WHERE status = 'HOLD';

-- Reputación consolidada por teléfono dentro del tenant (soporta citas familiares)
CREATE OR REPLACE VIEW tenant_phone_reputation AS
SELECT
  tenant_id,
  phone_wa,
  BOOL_OR(is_verified) AS is_verified,
  BOOL_OR(is_trusted) AS is_trusted,
  SUM(no_show_count)::INTEGER AS total_no_shows,
  MAX(last_cut_at) AS last_cut_at
FROM clients
GROUP BY tenant_id, phone_wa;

-- Función transaccional: limpia HOLD vencidos e inserta un nuevo HOLD (TTL 5 min)
CREATE OR REPLACE FUNCTION create_appointment_hold(
  p_tenant_id UUID,
  p_barber_id UUID,
  p_client_id UUID,
  p_service_id UUID,
  p_booked_for_name TEXT,
  p_start_at TIMESTAMPTZ,
  p_end_at TIMESTAMPTZ,
  p_amount_usd_ref NUMERIC,
  p_exchange_rate NUMERIC,
  p_short_token TEXT
) RETURNS appointments AS $$
DECLARE
  v_row appointments;
BEGIN
  -- 1. Limpieza inmediata de bloqueos HOLD vencidos
  DELETE FROM appointments
  WHERE status = 'HOLD' AND hold_expires_at < now();

  -- 2. Inserción protegida por EXCLUDE USING gist
  INSERT INTO appointments (
    tenant_id, barber_id, client_id, service_id, booked_for_name,
    start_at, end_at, status, hold_expires_at, amount_usd_ref,
    exchange_rate_snapshot, short_token
  ) VALUES (
    p_tenant_id, p_barber_id, p_client_id, p_service_id, p_booked_for_name,
    p_start_at, p_end_at, 'HOLD', now() + interval '5 minutes', p_amount_usd_ref,
    p_exchange_rate, p_short_token
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- Opcional en Supabase (pg_cron): ejecutar tick de limpieza cada 15 minutos
-- ============================================================================
-- SELECT cron.schedule(
--   'el-korte-cleanup-holds',
--   '*/15 * * * *',
--   $$ DELETE FROM appointments WHERE status = 'HOLD' AND hold_expires_at < now(); $$
-- );
