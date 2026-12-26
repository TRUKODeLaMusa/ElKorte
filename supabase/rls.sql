-- ============================================================================
-- EL KORTE — Row Level Security (RLS) Multi-Tenant
-- ============================================================================

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE barbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;

-- Helpers para resolver el tenant y rol del usuario autenticado (Google OAuth / Email)
CREATE OR REPLACE FUNCTION current_barber_id()
RETURNS UUID AS $$
  SELECT id FROM barbers
  WHERE LOWER(email_google) = LOWER(auth.jwt() ->> 'email')
    AND is_active = TRUE
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION current_barber_tenant_id()
RETURNS UUID AS $$
  SELECT tenant_id FROM barbers
  WHERE LOWER(email_google) = LOWER(auth.jwt() ->> 'email')
    AND is_active = TRUE
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION current_barber_role()
RETURNS barber_role AS $$
  SELECT role FROM barbers
  WHERE LOWER(email_google) = LOWER(auth.jwt() ->> 'email')
    AND is_active = TRUE
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_tenant_owner()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(current_barber_role() = 'OWNER', FALSE);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM barbers
    WHERE LOWER(email_google) = LOWER(auth.jwt() ->> 'email')
      AND role = 'SUPER_ADMIN'
      AND is_active = TRUE
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Tenants: solo staff del tenant o SUPER_ADMIN leen la tabla completa.
-- (Las páginas públicas /b/[slug] deben consultar una API Route o vista pública sin columnas de facturación.)
DROP POLICY IF EXISTS "tenants_public_read" ON tenants;
DROP POLICY IF EXISTS "tenants_staff_read" ON tenants;
CREATE POLICY "tenants_staff_read" ON tenants
  FOR SELECT USING (id = current_barber_tenant_id() OR is_super_admin());

DROP POLICY IF EXISTS "tenants_staff_update" ON tenants;
CREATE POLICY "tenants_staff_update" ON tenants
  FOR UPDATE USING ((id = current_barber_tenant_id() AND is_tenant_owner()) OR is_super_admin())
  WITH CHECK ((id = current_barber_tenant_id() AND is_tenant_owner()) OR is_super_admin());

DROP POLICY IF EXISTS "tenants_superadmin_all" ON tenants;
CREATE POLICY "tenants_superadmin_all" ON tenants
  FOR ALL USING (is_super_admin());

-- Branches
DROP POLICY IF EXISTS "branches_public_read" ON branches;
CREATE POLICY "branches_public_read" ON branches
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "branches_tenant_write" ON branches;
CREATE POLICY "branches_tenant_write" ON branches
  FOR ALL USING ((tenant_id = current_barber_tenant_id() AND is_tenant_owner()) OR is_super_admin())
  WITH CHECK ((tenant_id = current_barber_tenant_id() AND is_tenant_owner()) OR is_super_admin());

-- Barbers: no exponer email_google ni phone_wa públicamente; /b/[slug] debe pasar por API Route.
DROP POLICY IF EXISTS "barbers_public_read_active" ON barbers;
DROP POLICY IF EXISTS "barbers_staff_read" ON barbers;
CREATE POLICY "barbers_staff_read" ON barbers
  FOR SELECT USING (tenant_id = current_barber_tenant_id() OR is_super_admin());

DROP POLICY IF EXISTS "barbers_tenant_write" ON barbers;
CREATE POLICY "barbers_tenant_write" ON barbers
  FOR ALL USING ((tenant_id = current_barber_tenant_id() AND (is_tenant_owner() OR id = current_barber_id())) OR is_super_admin())
  WITH CHECK (
    is_super_admin()
    OR (tenant_id = current_barber_tenant_id() AND is_tenant_owner() AND role <> 'SUPER_ADMIN')
    OR (tenant_id = current_barber_tenant_id() AND id = current_barber_id() AND role = current_barber_role())
  );

-- Services
DROP POLICY IF EXISTS "services_public_read" ON services;
CREATE POLICY "services_public_read" ON services
  FOR SELECT USING (is_active = TRUE OR tenant_id = current_barber_tenant_id() OR is_super_admin());

DROP POLICY IF EXISTS "services_tenant_write" ON services;
CREATE POLICY "services_tenant_write" ON services
  FOR ALL USING ((tenant_id = current_barber_tenant_id() AND (is_tenant_owner() OR barber_id = current_barber_id())) OR is_super_admin())
  WITH CHECK ((tenant_id = current_barber_tenant_id() AND (is_tenant_owner() OR barber_id = current_barber_id())) OR is_super_admin());

-- Clients: privados por tenant (reservas públicas pasan por API route / Service Role)
-- Solo OWNER o SUPER_ADMIN pueden eliminar fichas; todo el staff del tenant puede leer/crear/editar.
DROP POLICY IF EXISTS "clients_tenant_isolation" ON clients;
DROP POLICY IF EXISTS "clients_tenant_select" ON clients;
DROP POLICY IF EXISTS "clients_tenant_insert" ON clients;
DROP POLICY IF EXISTS "clients_tenant_update" ON clients;
DROP POLICY IF EXISTS "clients_tenant_delete" ON clients;
CREATE POLICY "clients_tenant_select" ON clients
  FOR SELECT USING (tenant_id = current_barber_tenant_id() OR is_super_admin());
CREATE POLICY "clients_tenant_insert" ON clients
  FOR INSERT WITH CHECK (tenant_id = current_barber_tenant_id() OR is_super_admin());
CREATE POLICY "clients_tenant_update" ON clients
  FOR UPDATE USING (tenant_id = current_barber_tenant_id() OR is_super_admin())
  WITH CHECK (tenant_id = current_barber_tenant_id() OR is_super_admin());
CREATE POLICY "clients_tenant_delete" ON clients
  FOR DELETE USING ((tenant_id = current_barber_tenant_id() AND is_tenant_owner()) OR is_super_admin());

-- OTP: solo accesible vía service_role desde endpoints del servidor
DROP POLICY IF EXISTS "otp_deny_direct_client" ON otp_verifications;
CREATE POLICY "otp_deny_direct_client" ON otp_verifications
  FOR ALL USING (false);

-- Appointments: staff ve y gestiona solo su tenant
DROP POLICY IF EXISTS "appointments_tenant_isolation" ON appointments;
CREATE POLICY "appointments_tenant_isolation" ON appointments
  FOR ALL USING (tenant_id = current_barber_tenant_id() OR is_super_admin())
  WITH CHECK (tenant_id = current_barber_tenant_id() OR is_super_admin());
