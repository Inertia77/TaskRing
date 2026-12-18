-- GUCC is the sole persistent game-level region source.
-- Local baseline predates the legacy game-policy RPC and table; production contains them.
-- Replace the existing authenticated CAS RPC before removing the redundant column.
do $migration$
begin
 if to_regprocedure('public.save_taskring_workspace_config_v2(bigint,jsonb,bigint,jsonb,jsonb,jsonb)') is not null then
  execute $migration_function$
CREATE OR REPLACE FUNCTION public.save_taskring_workspace_config_v2(p_expected_revision bigint, p_configuration jsonb, p_routine_revision bigint, p_routine_changes jsonb, p_policy_changes jsonb, p_ops_changes jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); item jsonb; prior jsonb; next_policy public.game_play_policies%rowtype; next_ops public.game_ops_tasks%rowtype; result jsonb;
begin
 if uid is null then raise exception 'Authentication required';end if;
 if jsonb_typeof(p_policy_changes)<>'array' or jsonb_typeof(p_ops_changes)<>'array' or jsonb_array_length(p_policy_changes)>1000 or jsonb_array_length(p_ops_changes)>1000 then raise exception 'Invalid game changes';end if;
 result:=public.save_taskring_workspace_config(p_expected_revision,p_configuration,p_routine_revision,p_routine_changes);
 for item in select value from jsonb_array_elements(p_policy_changes) loop
  prior:=null;
  select to_jsonb(p)-'user_id' into prior from public.game_play_policies p where p.user_id=uid and p.game_key=item->>'game_key' for update;
  if prior is distinct from nullif(item->'expected','null'::jsonb) then raise exception 'Game policy changed; refresh and retry: %',item->>'game_key' using errcode='40001';end if;
  if item->>'op'<>'upsert' then raise exception 'Policy removal must use F tier, not deletion';end if;
  next_policy:=jsonb_populate_record(null::public.game_play_policies,item->'next');
  if next_policy.game_key is distinct from item->>'game_key' then raise exception 'Game key is immutable';end if;
  insert into public.game_play_policies(user_id,game_key,game_name,play_tier,story_focus,game_kind,routine_policy,limited_event_policy,sort_order,effective_on,updated_at)
  values(uid,next_policy.game_key,next_policy.game_name,next_policy.play_tier,coalesce(next_policy.story_focus,false),next_policy.game_kind,next_policy.routine_policy,next_policy.limited_event_policy,next_policy.sort_order,coalesce(next_policy.effective_on,current_date),clock_timestamp())
  on conflict(user_id,game_key) do update set game_name=excluded.game_name,play_tier=excluded.play_tier,story_focus=excluded.story_focus,game_kind=excluded.game_kind,routine_policy=excluded.routine_policy,limited_event_policy=excluded.limited_event_policy,sort_order=excluded.sort_order,effective_on=excluded.effective_on,updated_at=excluded.updated_at;
 end loop;
 for item in select value from jsonb_array_elements(p_ops_changes) loop
  prior:=null;
  select to_jsonb(t)-'user_id' into prior from public.game_ops_tasks t where t.user_id=uid and t.task_key=item->>'task_key' for update;
  if prior is distinct from nullif(item->'expected','null'::jsonb) then raise exception 'Game operations changed; refresh and retry: %',item->>'task_key' using errcode='40001';end if;
  if prior is not null and prior->>'archived_at' is not null then raise exception 'Archived operation cannot be replaced through configuration import';end if;
  if item->>'op'='archive' then
   if prior is null then raise exception 'Cannot archive missing operation';end if;
   update public.game_ops_tasks set lifecycle_status='ARCHIVED',archive_reason='REPLACED',archived_at=clock_timestamp(),user_action='NONE' where user_id=uid and task_key=item->>'task_key';
  elsif item->>'op'='upsert' then
   next_ops:=jsonb_populate_record(null::public.game_ops_tasks,item->'next');
   if next_ops.task_key is distinct from item->>'task_key' then raise exception 'Operation key is immutable';end if;
   if next_ops.server not in ('CN','GLOBAL') then raise exception 'Operation requires an explicit verified region' using errcode='23514';end if;
   if next_ops.lifecycle_status='ARCHIVED' then raise exception 'Archive requires explicit archive operation';end if;
   if prior is null then
    if not exists (select 1 from public.game_play_policies p where p.user_id=uid and p.game_key=case when next_ops.game='ENF' then 'endfield' else lower(next_ops.game) end and p.game_kind='live_service' and p.play_tier<>5) then
     raise exception 'Game operation region must match a confirmed game policy' using errcode='23514';
    end if;
    insert into public.game_ops_tasks(user_id,task_key,game,server,task_name,task_type,period,open_at,deadline_at,gameplay_end_at,claim_end_at,lifecycle_status,priority,verification,source_level,source_url,notes,last_verified_at,open_date,deadline_date,last_verified_date)
    values(uid,next_ops.task_key,next_ops.game,next_ops.server,next_ops.task_name,next_ops.task_type,next_ops.period,next_ops.open_at,next_ops.deadline_at,next_ops.gameplay_end_at,next_ops.claim_end_at,coalesce(next_ops.lifecycle_status,'TO_VERIFY'),coalesce(next_ops.priority,'NORMAL'),coalesce(next_ops.verification,'TO_VERIFY'),next_ops.source_level,next_ops.source_url,next_ops.notes,next_ops.last_verified_at,next_ops.open_date,next_ops.deadline_date,next_ops.last_verified_date);
   else
    update public.game_ops_tasks set game=next_ops.game,server=next_ops.server,task_name=next_ops.task_name,task_type=next_ops.task_type,period=next_ops.period,open_at=next_ops.open_at,deadline_at=next_ops.deadline_at,gameplay_end_at=next_ops.gameplay_end_at,claim_end_at=next_ops.claim_end_at,lifecycle_status=coalesce(next_ops.lifecycle_status,'TO_VERIFY'),priority=coalesce(next_ops.priority,'NORMAL'),verification=coalesce(next_ops.verification,'TO_VERIFY'),source_level=next_ops.source_level,source_url=next_ops.source_url,notes=next_ops.notes,last_verified_at=next_ops.last_verified_at,open_date=next_ops.open_date,deadline_date=next_ops.deadline_date,last_verified_date=next_ops.last_verified_date where user_id=uid and task_key=next_ops.task_key;
   end if;
  else raise exception 'Invalid operation';end if;
 end loop;
 return jsonb_build_object('workspace',public.get_taskring_workspace(),'game',public.get_taskring_game_configuration());
end $function$

$migration_function$;
 end if;
end
$migration$;
alter table if exists public.game_play_policies drop column if exists server_scope;
