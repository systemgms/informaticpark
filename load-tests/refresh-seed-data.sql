-- Regenerates load-tests/seed-data.json from EVERY non-deleted asset and
-- custodian in the database, not just the 'LT' rows that seed.sql inserts.
-- Use it after restoring a production copy (or any other data set) so the
-- k6 scripts pick random ids that exist in that database.
--
-- Read-only apart from writing the JSON file. Run from load-tests/ so the
-- file lands next to the k6 scripts that open() it:
--   cd load-tests && psql "$LOCAL_DATABASE_URL" -f refresh-seed-data.sql

\t
\a
\o seed-data.json
SELECT json_build_object(
  'assetIds', (SELECT COALESCE(json_agg(id ORDER BY id), '[]') FROM "Asset" WHERE "isDeleted" = false),
  'custodianIds', (SELECT COALESCE(json_agg(id ORDER BY id), '[]') FROM "Custodian" WHERE "isDeleted" = false)
);
\o
\a
\t
