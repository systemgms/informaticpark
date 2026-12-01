-- Seeds 153 assets across 46 custodians for the OE3 load tests, matching
-- the production counts (153 activos, 46 custodios). Everything is
-- prefixed 'LT' (identifier/code) so cleanup.sql can remove exactly these
-- rows and nothing else. Idempotent: safe to re-run (ON CONFLICT DO NOTHING
-- on the unique identifier/code columns).
--
-- Run from load-tests/ so the generated seed-data.json lands next to the k6
-- scripts that read it:
--   cd load-tests && psql "$DATABASE_URL" -f seed.sql
--
-- IMPORTANT: point DATABASE_URL at the LOCAL database (see README
-- "Prerrequisitos"), never at a shared/remote one.
--
-- If a previous seed (14 custodios / 152 activos) is already in the local
-- database, run cleanup.sql first so the counts come out exact.

BEGIN;

-- 46 custodians (one per "custodio" in production), with generic names so no
-- real personal data is copied into the test fixtures.
INSERT INTO "Custodian" ("fullName", "identifier", "unit", "isDeleted", "createdAt", "updatedAt")
SELECT
  'LT Custodio ' || lpad(gs::text, 3, '0'),
  'LT-CUST-' || lpad(gs::text, 3, '0'),
  (ARRAY['Dirección Financiera','Talento Humano','Secretaría General','Obras Públicas',
         'Planificación','Sistemas','Comunicación Social','Compras Públicas',
         'Contabilidad','Bodega General','Atención Ciudadana','Avalúos y Catastros',
         'Turismo','Alcaldía'])[1 + (gs % 14)],
  false,
  now(),
  now()
FROM generate_series(1, 46) AS gs
ON CONFLICT ("identifier") DO NOTHING;

-- 153 assets (~3 per custodian), cycling through plausible equipment types,
-- brands and conditions so stats/list/search/detail all see realistic data.
INSERT INTO "Asset" (
  "code", "assetName", "brand", "model", "serialNumber",
  "location", "physicalLocation", "condition", "custodianId",
  "isDeleted", "createdAt", "updatedAt"
)
SELECT
  'LT-' || lpad(gs::text, 4, '0'),
  (ARRAY['Computadora de escritorio','Laptop','Monitor','Impresora','Escáner',
         'Proyector','UPS','Switch de red','Teléfono IP','Tablet'])[1 + (gs % 10)],
  (ARRAY['Dell','HP','Lenovo','Epson','Canon','Samsung','LG','TP-Link','Cisco'])[1 + (gs % 9)],
  'MOD-' || (1000 + gs),
  'SN-LT-' || lpad(gs::text, 6, '0'),
  'Riobamba',
  (ARRAY['Piso 1','Piso 2','Piso 3','Bodega','Oficina principal'])[1 + (gs % 5)],
  (ARRAY['BUENO','BUENO','BUENO','MALO','EN_MANTENIMIENTO']::"AssetCondition"[])[1 + (gs % 5)],
  (SELECT id FROM "Custodian" WHERE identifier = 'LT-CUST-' || lpad((1 + (gs % 46))::text, 3, '0')),
  false,
  now(),
  now()
FROM generate_series(1, 153) AS gs
ON CONFLICT ("code") DO NOTHING;

COMMIT;

-- Emit the seeded ids as JSON for the k6 scripts (load-tests/journey.js
-- reads load-tests/seed-data.json via open()).
\t
\a
\o seed-data.json
SELECT json_build_object(
  'assetIds', (SELECT COALESCE(json_agg(id ORDER BY id), '[]') FROM "Asset" WHERE code LIKE 'LT-%'),
  'custodianIds', (SELECT COALESCE(json_agg(id ORDER BY id), '[]') FROM "Custodian" WHERE identifier LIKE 'LT-%')
);
\o
\a
\t
