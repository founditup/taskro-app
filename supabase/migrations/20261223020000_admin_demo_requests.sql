-- Review active sample requests in the signed-in operations console.
create function public.admin_demo_requests() returns table(id uuid,state jsonb,version integer,expires_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.is_admin(array['operations']::public.admin_role[]) then
  raise exception 'Operations administrator required' using errcode='42501';
 end if;
 return query select r.id,r.state,r.version,r.expires_at from public.demo_rooms r
 where r.expires_at>now() and jsonb_array_length(r.state->'tasks')>0
 order by r.expires_at desc limit 100;
end $$;
revoke all on function public.admin_demo_requests() from public,anon;
grant execute on function public.admin_demo_requests() to authenticated;
notify pgrst,'reload schema';
