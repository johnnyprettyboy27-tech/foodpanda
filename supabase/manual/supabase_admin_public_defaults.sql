-- Provider-admin-only remediation for broad future-object grants in public.
--
-- This is intentionally NOT a project migration: the connected project's
-- `postgres` role is neither a member of nor superuser for `supabase_admin`,
-- so normal application migrations cannot change this role's default ACLs.
-- Run only from a platform-admin/superuser session authorized to alter
-- defaults for `supabase_admin`. Do not grant `supabase_admin` to `postgres`
-- merely to run this script. Keep application migrations on `postgres`.

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM PUBLIC, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE ALL PRIVILEGES ON SEQUENCES FROM PUBLIC, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO service_role;

-- PostgreSQL grants EXECUTE on new functions to PUBLIC by default; unlike a
-- schema-local revoke, this global revoke removes that built-in default.
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated, service_role;
