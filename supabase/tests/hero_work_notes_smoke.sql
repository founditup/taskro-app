-- Disposable database only, after migration. All fixtures and writes roll back.
begin;
do $$
declare c uuid:=gen_random_uuid(); h uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid(); a uuid:=gen_random_uuid();
  t public.tasks; category uuid; n public.task_hero_work_notes; s public.task_status;
begin
  insert into auth.users(id,raw_user_meta_data,email) values
    (c,'{"full_name":"Notes customer"}',c::text||'@example.invalid'),
    (h,'{"full_name":"Notes hero","role":"hero"}',h::text||'@example.invalid'),
    (stranger,'{"full_name":"Notes outsider","role":"hero"}',stranger::text||'@example.invalid'),
    (a,'{"full_name":"Notes admin"}',a::text||'@example.invalid');
  update public.profiles set status='active' where id in(c,h,stranger,a);
  insert into public.admin_memberships(user_id,role) values(a,'operations');
  insert into public.categories(slug,name) values('notes-qa-'||c,'{"en":"Notes QA"}') returning id into category;
  perform set_config('request.jwt.claim.sub',c::text,true);
  set local role authenticated;
  insert into public.tasks(customer_id,category_id,title,description)
    values(c,category,'Notes QA task','Original customer description') returning * into t;
  reset role;
  perform set_config('request.jwt.claim.sub',a::text,true);
  update public.tasks set approval_status='approved',approved_by=a,approved_at=now(),assigned_hero_id=h,status='assigned',version=version+1 where id=t.id returning * into t;
  perform set_config('request.jwt.claim.sub',h::text,true);
  set local role authenticated;
  begin
    perform public.save_task_hero_work_notes(t.id,'Too early',0);
    raise exception 'Unaccepted task allowed notes';
  exception when insufficient_privilege then null; end;
  t:=public.transition_task_status(t.id,'accepted',t.version);
  n:=public.save_task_hero_work_notes(t.id,'  First work details  ',0);
  assert n.body='First work details' and n.version=1 and n.updated_by=h;
  assert (select count(*)=1 from public.task_hero_work_notes where task_id=t.id);
  begin
    perform public.save_task_hero_work_notes(t.id,'Lost update',0);
    raise exception 'Stale note overwrite succeeded';
  exception when serialization_failure then null; end;
  begin
    perform public.save_task_hero_work_notes(t.id,'No version',null);
    raise exception 'Missing version succeeded';
  exception when serialization_failure then null; end;
  begin
    perform public.save_task_hero_work_notes(t.id,repeat('x',4001),1);
    raise exception 'Oversized note succeeded';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.save_task_hero_work_notes(t.id,null,1);
    raise exception 'Null note succeeded';
  exception when invalid_parameter_value then null; end;
  begin
    update public.task_hero_work_notes set body='Bypass RPC',version=999 where task_id=t.id;
    raise exception 'Direct update succeeded';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.task_hero_work_notes(task_id,body,updated_by) values(t.id,'Spoof actor',c);
    raise exception 'Direct insert succeeded';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.task_hero_work_notes where task_id=t.id;
    raise exception 'Direct delete succeeded';
  exception when insufficient_privilege then null; end;
  -- Customer and admin read the note, but neither may write it.
  foreach stranger in array array[c,a] loop
    perform set_config('request.jwt.claim.sub',stranger::text,true);
    assert (select body='First work details' from public.task_hero_work_notes where task_id=t.id);
    begin
      perform public.save_task_hero_work_notes(t.id,'Unauthorized edit',1);
      raise exception 'Customer/admin wrote notes';
    exception when insufficient_privilege then null; end;
  end loop;
  select id into stranger from public.profiles where full_name='Notes outsider' and id not in(c,h,a) limit 1;
  perform set_config('request.jwt.claim.sub',stranger::text,true);
  assert not exists(select 1 from public.task_hero_work_notes where task_id=t.id), 'Unrelated hero read notes';
  begin
    perform public.save_task_hero_work_notes(t.id,'Stranger edit',1);
    raise exception 'Stranger wrote notes';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',h::text,true);
  n:=public.save_task_hero_work_notes(t.id,'',1);
  assert n.body='' and n.version=2, 'Clearing notes failed';
  n:=public.save_task_hero_work_notes(t.id,repeat('🙂',4000),2);
  assert char_length(n.body)=4000 and n.version=3, 'Unicode boundary failed';
  reset role;
  update public.profiles set status='suspended' where id=h;
  set local role authenticated;
  begin
    perform public.save_task_hero_work_notes(t.id,'Suspended edit',3);
    raise exception 'Suspended hero wrote notes';
  exception when insufficient_privilege then null; end;
  reset role;
  update public.profiles set status='active' where id=h;
  -- Test every writable stage without invoking completion/proof side effects.
  foreach s in array array['en_route','arrived','started','in_progress','proof_submitted','awaiting_confirmation']::public.task_status[] loop
    update public.tasks set status=s,version=version+1 where id=t.id;
    set local role authenticated;
    n:=public.save_task_hero_work_notes(t.id,s::text,n.version);
    reset role;
  end loop;
  foreach s in array array['cancelled','expired','failed','disputed','refunded','payment_released','rated']::public.task_status[] loop
    update public.tasks set status=s,version=version+1 where id=t.id;
    set local role authenticated;
    begin
      perform public.save_task_hero_work_notes(t.id,'Closed task edit',n.version);
      raise exception 'Closed task allowed notes';
    exception when insufficient_privilege then null; end;
    assert exists(select 1 from public.task_hero_work_notes where task_id=t.id), 'Closed task lost read access';
    reset role;
  end loop;
  update public.tasks set status='accepted',accepted_at=null,version=version+1 where id=t.id;
  set local role authenticated;
  begin
    perform public.save_task_hero_work_notes(t.id,'Missing acceptance',n.version);
    raise exception 'Missing acceptance timestamp allowed notes';
  exception when insufficient_privilege then null; end;
  reset role;
  update public.tasks set assigned_hero_id=stranger,accepted_at=now(),version=version+1 where id=t.id;
  set local role authenticated;
  assert not exists(select 1 from public.task_hero_work_notes where task_id=t.id), 'Previous hero retained read access';
  begin
    perform public.save_task_hero_work_notes(t.id,'Previous hero edit',n.version);
    raise exception 'Previous hero wrote notes';
  exception when insufficient_privilege then null; end;
  reset role;
  assert (select description='Original customer description' from public.tasks where id=t.id);
  assert not has_table_privilege('anon','public.task_hero_work_notes','SELECT');
  assert not has_function_privilege('anon','public.save_task_hero_work_notes(uuid,text,integer)','EXECUTE');
  raise notice 'Hero notes participant read, assigned-active accepted write, stale versions, direct-write denial, limits, reassignment and preserved customer description passed';
end $$;
select 'PASS hero work notes participant reads, accepted-active assigned-Hero writes, conflicts, limits, spoof protection and preserved customer description' as result;
rollback;
