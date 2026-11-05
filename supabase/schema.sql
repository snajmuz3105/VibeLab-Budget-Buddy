-- Run once in the SQL Editor of YOUR Supabase project.
-- Atomic, versioned snapshots keep transactions, goals and rewards consistent.
create table if not exists public.budget_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload ?& array['version', 'profile', 'transactions', 'budgets', 'goals', 'rewards', 'purchases']
    and payload->>'version' = '1'
    and jsonb_typeof(payload->'transactions') = 'array'
    and jsonb_typeof(payload->'budgets') = 'array'
    and jsonb_typeof(payload->'goals') = 'array'
    and octet_length(payload::text) <= 2000000
  ),
  version bigint not null default 1 check (version > 0),
  updated_at timestamptz not null default now()
);

alter table public.budget_states enable row level security;
revoke all on public.budget_states from anon;
grant select, insert, update on public.budget_states to authenticated;

drop policy if exists "Read own budget" on public.budget_states;
create policy "Read own budget" on public.budget_states for select to authenticated
using ((select auth.uid()) = user_id);
drop policy if exists "Create own budget" on public.budget_states;
create policy "Create own budget" on public.budget_states for insert to authenticated
with check ((select auth.uid()) = user_id);
drop policy if exists "Update own budget" on public.budget_states;
create policy "Update own budget" on public.budget_states for update to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.save_budget_state(new_payload jsonb, expected_version bigint)
returns bigint
language plpgsql security invoker set search_path = ''
as $$
declare result_version bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if expected_version = 0 then
    insert into public.budget_states(user_id, payload, version)
    values (auth.uid(), new_payload, 1)
    on conflict (user_id) do nothing
    returning version into result_version;
  else
    update public.budget_states
    set payload = new_payload, version = version + 1, updated_at = now()
    where user_id = auth.uid() and version = expected_version
    returning version into result_version;
  end if;
  if result_version is null then raise exception 'VERSION_CONFLICT' using errcode = '40001'; end if;
  return result_version;
end;
$$;
revoke all on function public.save_budget_state(jsonb, bigint) from public, anon;
grant execute on function public.save_budget_state(jsonb, bigint) to authenticated;

-- Readable reporting views. security_invoker preserves the underlying owner policy.
create or replace view public.financial_transactions with (security_invoker = true) as
select b.user_id, t->>'id' as id, t->>'type' as type, t->>'date' as date,
       t->>'description' as description, t->>'category' as category,
       (t->>'amount')::bigint as amount_cents, b.payload->'profile'->>'currency' as currency
from public.budget_states b cross join lateral jsonb_array_elements(b.payload->'transactions') t;
create or replace view public.category_budgets with (security_invoker = true) as
select b.user_id, t->>'id' as id, t->>'month' as month, t->>'category' as category,
       (t->>'limit')::bigint as limit_cents
from public.budget_states b cross join lateral jsonb_array_elements(b.payload->'budgets') t;
create or replace view public.savings_goals with (security_invoker = true) as
select b.user_id, t->>'id' as id, t->>'name' as name, t->>'kind' as occasion,
       (t->>'target')::bigint as target_cents, t->>'deadline' as deadline,
       t->'contributions' as contributions
from public.budget_states b cross join lateral jsonb_array_elements(b.payload->'goals') t;
revoke all on public.financial_transactions, public.category_budgets, public.savings_goals from anon;
grant select on public.financial_transactions, public.category_budgets, public.savings_goals to authenticated;
