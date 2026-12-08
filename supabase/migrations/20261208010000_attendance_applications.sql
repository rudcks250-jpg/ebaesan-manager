-- 출근 신청은 기존 휴무/월차 기록과 완전히 분리합니다.
-- leave_requests의 기존 행은 수정·삭제·변환하지 않습니다.

alter table public.employees
  add column if not exists fixed_workdays smallint[] not null default '{}';

alter table public.employees
  drop constraint if exists employees_fixed_workdays_check;
alter table public.employees
  add constraint employees_fixed_workdays_check
  check (fixed_workdays <@ array[1,2,3,4,5,6,7]::smallint[]);

create table if not exists public.attendance_applications (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  week_start_date date not null,
  selected_weekdays smallint[] not null default '{}',
  note text,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_applications_week_monday_check
    check (extract(isodow from week_start_date) = 1),
  constraint attendance_applications_weekdays_check
    check (selected_weekdays <@ array[1,2,3,4,5,6,7]::smallint[]),
  unique(employee_id, week_start_date)
);

create index if not exists idx_attendance_applications_week
  on public.attendance_applications(week_start_date, employee_id);

create table if not exists public.attendance_application_weeks (
  week_start_date date primary key,
  required_counts jsonb not null default '{"1":7,"2":7,"3":7,"4":7,"5":8,"6":7,"7":7}'::jsonb,
  is_closed boolean not null default false,
  closed_at timestamptz,
  closed_by uuid references public.employees(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint attendance_application_weeks_monday_check
    check (extract(isodow from week_start_date) = 1)
);

drop trigger if exists trg_attendance_applications_updated_at on public.attendance_applications;
create trigger trg_attendance_applications_updated_at
before update on public.attendance_applications
for each row execute function public.set_updated_at();

drop trigger if exists trg_attendance_application_weeks_updated_at on public.attendance_application_weeks;
create trigger trg_attendance_application_weeks_updated_at
before update on public.attendance_application_weeks
for each row execute function public.set_updated_at();

alter table public.attendance_applications enable row level security;
alter table public.attendance_application_weeks enable row level security;

drop policy if exists attendance_applications_select on public.attendance_applications;
create policy attendance_applications_select on public.attendance_applications
for select to authenticated
using (public.is_admin() or employee_id = public.current_employee_id());

drop policy if exists attendance_applications_insert_self on public.attendance_applications;
create policy attendance_applications_insert_self on public.attendance_applications
for insert to authenticated
with check (
  employee_id = public.current_employee_id()
  and not coalesce((select is_closed from public.attendance_application_weeks w where w.week_start_date = attendance_applications.week_start_date), false)
);

drop policy if exists attendance_applications_insert_admin on public.attendance_applications;
create policy attendance_applications_insert_admin on public.attendance_applications
for insert to authenticated with check (public.is_admin());

drop policy if exists attendance_applications_update on public.attendance_applications;
create policy attendance_applications_update on public.attendance_applications
for update to authenticated
using (
  public.is_admin()
  or (
    employee_id = public.current_employee_id()
    and not coalesce((select is_closed from public.attendance_application_weeks w where w.week_start_date = attendance_applications.week_start_date), false)
  )
)
with check (
  public.is_admin()
  or (
    employee_id = public.current_employee_id()
    and not coalesce((select is_closed from public.attendance_application_weeks w where w.week_start_date = attendance_applications.week_start_date), false)
  )
);

drop policy if exists attendance_application_weeks_select on public.attendance_application_weeks;
create policy attendance_application_weeks_select on public.attendance_application_weeks
for select to authenticated using (true);

drop policy if exists attendance_application_weeks_admin_all on public.attendance_application_weeks;
create policy attendance_application_weeks_admin_all on public.attendance_application_weeks
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 관리자는 직원 수정 화면에서 고정 근무일을 변경할 수 있습니다.
-- 기존 employees_admin_all 정책을 그대로 사용하며, 직원은 자신의 프로필 조회로 확인만 가능합니다.
