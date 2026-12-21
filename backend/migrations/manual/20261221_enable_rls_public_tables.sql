-- Turn on row level security (RLS) for every table in the public schema.
--
-- WHY: Supabase exposes the public schema through its REST API. With RLS off,
-- anyone holding the project's public "anon" key could read, change or delete
-- every row (customers, password hashes, orders, sales, stock). Supabase's
-- security advisor flagged all 21 tables as critical.
--
-- SAFE FOR THE APP: the Flask backend connects with a direct Postgres login
-- (DATABASE_URL), as the owner role "postgres", which bypasses RLS. This
-- application does not use the Supabase REST API or client library, so no
-- policies are needed. With RLS on and no policies, the REST API returns
-- nothing to anon/authenticated callers.
--
-- ALREADY APPLIED to the live project on 2026-12-21 (migration
-- "enable_rls_public_tables"). Kept here as a record; safe to run again.
--
-- NEW TABLES: tables created later through the SQL editor start with RLS off.
-- Run this block again after adding a table.
--
-- ROLLBACK for one table (only if the backend is ever changed to connect with
-- a role that does not bypass RLS):
--   ALTER TABLE public.<table> DISABLE ROW LEVEL SECURITY;

DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;

-- Verify: tables_with_rls should equal tables_total.
SELECT COUNT(*) FILTER (WHERE c.relrowsecurity) AS tables_with_rls,
       COUNT(*) AS tables_total
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r';
