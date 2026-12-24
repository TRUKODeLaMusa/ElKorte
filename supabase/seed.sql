-- ============================================================================
-- EL KORTE — Seed realista para Venezuela (3 Tenants + 1 Super-Admin)
-- ============================================================================

-- 1. Barbería Demo Principal: Barbería El Chamo (Plan BARBERIA)
INSERT INTO tenants (
  id, slug, name, tagline, city, whatsapp_admin, plan, status,
  wa_quota_limit, wa_quota_used, reminder_offset_hours, cancel_window_hours,
  exchange_rate_bcv, pago_movil_json, trial_ends_at
) VALUES (
  '11111111-1111-1111-1111-111111111111',
  'barberia-el-chamo',
  'Barbería El Chamo',
  'Más que un corte, es tu terapia. Tu silla, tu tiempo, sin interrupciones.',
  'Caracas — Chacao',
  '+584121234567',
  'BARBERIA',
  'ACTIVE',
  400,
  78,
  3,
  6,
  64.50,
  '{"bank":"0102 — Banco de Venezuela","idNumber":"J-50123456-7","phone":"0412-1234567","holderName":"Barbería El Chamo"}'::jsonb,
  NULL
) ON CONFLICT (slug) DO NOTHING;

-- 2. Barbero Independiente: Korte Urbano by Jesús
INSERT INTO tenants (
  id, slug, name, tagline, city, whatsapp_admin, plan, status,
  wa_quota_limit, wa_quota_used, reminder_offset_hours, cancel_window_hours,
  exchange_rate_bcv, trial_ends_at
) VALUES (
  '22222222-2222-2222-2222-222222222222',
  'jesus-fade-studio',
  'Jesús Fade Studio',
  'Precisión de navaja y cero espera.',
  'Valencia — Prebo',
  '+584145550199',
  'INDEPENDIENTE',
  'TRIAL',
  120,
  19,
  24,
  6,
  64.50,
  now() + interval '5 days'
) ON CONFLICT (slug) DO NOTHING;

-- 3. Multi-Sede: Casa Navaja Ve
INSERT INTO tenants (
  id, slug, name, tagline, city, whatsapp_admin, plan, status,
  wa_quota_limit, wa_quota_used, reminder_offset_hours, cancel_window_hours,
  exchange_rate_bcv, trial_ends_at
) VALUES (
  '33333333-3333-3333-3333-333333333333',
  'casa-navaja-ve',
  'Casa Navaja Ve',
  'El oficio de la barbería venezolana en alto nivel.',
  'Maracaibo — Tierra Negra',
  '+584247778899',
  'MULTI_SEDE',
  'GRACE_PERIOD',
  900,
  642,
  3,
  6,
  64.50,
  NULL
) ON CONFLICT (slug) DO NOTHING;

-- Sedes
INSERT INTO branches (id, tenant_id, name, address, maps_url) VALUES
  ('b1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Sede Chacao', 'Av. Francisco de Miranda, C.C. Chacao Local 14, Caracas', 'https://maps.google.com/?q=Chacao+Caracas'),
  ('b2222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', 'Estudio Prebo', 'Calle 138, Res. Prebo Nivel PB, Valencia', 'https://maps.google.com/?q=Prebo+Valencia'),
  ('b3333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', 'Sede Tierra Negra', 'Av. 10 con Calle 72, Maracaibo', 'https://maps.google.com/?q=Tierra+Negra+Maracaibo'),
  ('b3333334-3333-3333-3333-333333333334', '33333333-3333-3333-3333-333333333333', 'Sede 5 de Julio', 'Av. 5 de Julio, Local 3, Maracaibo', 'https://maps.google.com/?q=5+de+Julio+Maracaibo')
ON CONFLICT (id) DO NOTHING;

-- Barberos / Barberas + Super-Admin
INSERT INTO barbers (id, tenant_id, branch_id, email_google, role, name, phone_wa, specialty) VALUES
  ('c1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'admin@elkorte.app', 'SUPER_ADMIN', 'Equipo El Korte', '+584120000000', 'Plataforma'),
  ('c1111112-1111-1111-1111-111111111112', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'carlos@elchamo.ve', 'OWNER', 'Carlos "El Chamo" Mendoza', '+584121234567', 'Low Fade & Navaja'),
  ('c1111113-1111-1111-1111-111111111113', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'valeria@elchamo.ve', 'BARBER', 'Valeria Rivas', '+584241112233', 'Skin Fade & Diseño'),
  ('c1111114-1111-1111-1111-111111111114', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'diego@elchamo.ve', 'BARBER', 'Diego Rojas', '+584169998877', 'Clásico & Barba'),
  ('c2222221-2222-2222-2222-222222222221', '22222222-2222-2222-2222-222222222222', 'b2222222-2222-2222-2222-222222222222', 'jesus@fadestudio.ve', 'OWNER', 'Jesús Alvarado', '+584145550199', 'Taper & Degradado')
ON CONFLICT (email_google) DO NOTHING;

-- Servicios (Barbería El Chamo)
INSERT INTO services (id, tenant_id, name, description, duration_min, buffer_min, price_usd_ref, default_cycle_days) VALUES
  ('d1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Corte Clásico / Degradado', 'Fade limpio a navaja, lavado express y peinado con cera mate.', 40, 5, 10.00, 21),
  ('d1111112-1111-1111-1111-111111111112', '11111111-1111-1111-1111-111111111111', 'Corte + Barba Terapia', 'Degradado completo, toalla caliente, perfilado de barba y aceite.', 60, 5, 15.00, 15),
  ('d1111113-1111-1111-1111-111111111113', '11111111-1111-1111-1111-111111111111', 'Ritual de Barba', 'Toalla caliente, navaja clásica, bálsamo y contorno definido.', 30, 5, 7.00, 15),
  ('d1111114-1111-1111-1111-111111111114', '11111111-1111-1111-1111-111111111111', 'Cejas + Contorno Express', 'Mantenimiento rápido entre cortes con navaja de precisión.', 20, 5, 5.00, 15)
ON CONFLICT (id) DO NOTHING;

-- Clientes de muestra
INSERT INTO clients (id, tenant_id, name, phone_wa, is_verified, is_trusted, short_token, cut_tags, cut_notes, cycle_days, last_cut_at, referral_code, loyalty_stamps) VALUES
  ('e1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Gabriel Torres', '+584128881122', TRUE, TRUE, 'cli-gab1', ARRAY['Low Fade', '0.5', 'Navaja', 'Cejas'], 'Natural atrás, no subir mucho los lados.', 15, now() - interval '15 days', 'GABRIEL-7K', 5),
  ('e1111112-1111-1111-1111-111111111112', '11111111-1111-1111-1111-111111111111', 'Luis Hernández', '+584243334455', TRUE, TRUE, 'cli-lui2', ARRAY['Mid Fade', 'Barba Larga', 'Toalla Caliente'], 'Peina hacia la derecha con polvo texturizante.', 21, now() - interval '22 days', 'LUIS-4M', 2),
  ('e1111113-1111-1111-1111-111111111113', '11111111-1111-1111-1111-111111111111', 'Andrés Salazar', '+584146667788', TRUE, FALSE, 'cli-and3', ARRAY['Taper Fade', 'Tijera Arriba'], 'Dejar volumen en el fleco.', 30, now() - interval '31 days', 'ANDRES-9P', 1)
ON CONFLICT (short_token) DO NOTHING;
