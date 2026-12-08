-- 직원은 고정 근무일을 최초 1회만 직접 확정할 수 있습니다.
-- 확정 후 변경은 기존 관리자 직원관리 화면에서만 가능합니다.
alter table public.employees
  add column if not exists fixed_workdays_confirmed_at timestamptz;

-- 이미 관리자가 고정 근무일을 지정한 직원은 확정 완료 상태로 간주합니다.
update public.employees
set fixed_workdays_confirmed_at = coalesce(updated_at, now())
where coalesce(array_length(fixed_workdays, 1), 0) > 0
  and fixed_workdays_confirmed_at is null;

create or replace function public.confirm_own_fixed_workdays(p_fixed_workdays smallint[])
returns public.employees
language plpgsql
security definer
set search_path = public
as $$
declare
  v_employee public.employees;
begin
  if p_fixed_workdays is null
     or coalesce(array_length(p_fixed_workdays, 1), 0) = 0
     or not (p_fixed_workdays <@ array[1,2,3,4,5,6,7]::smallint[])
     or cardinality(p_fixed_workdays) <> cardinality(array(select distinct unnest(p_fixed_workdays))) then
    raise exception '고정 근무 요일을 올바르게 선택해주세요.';
  end if;

  select * into v_employee
  from public.employees
  where auth_user_id = auth.uid()
  for update;

  if not found then
    raise exception '직원 정보를 확인할 수 없습니다.';
  end if;

  if v_employee.fixed_workdays_confirmed_at is not null
     or coalesce(array_length(v_employee.fixed_workdays, 1), 0) > 0 then
    raise exception '고정 근무일은 이미 확정되었습니다. 변경은 관리자에게 문의해주세요.';
  end if;

  update public.employees
  set fixed_workdays = p_fixed_workdays,
      fixed_workdays_confirmed_at = now(),
      updated_at = now()
  where id = v_employee.id
  returning * into v_employee;

  return v_employee;
end;
$$;

revoke all on function public.confirm_own_fixed_workdays(smallint[]) from public, anon;
grant execute on function public.confirm_own_fixed_workdays(smallint[]) to authenticated;
