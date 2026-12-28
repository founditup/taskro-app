-- The project-level RLS event trigger is only for schema DDL. Application roles
-- must not be able to invoke its security-definer function directly.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
