-- 기존 코드에 정의되어 있던 고정 근무일을 신규 직원 설정으로 이전합니다.
-- 과거 스케줄과 휴무/출근 신청 기록은 변경하지 않습니다.
update public.employees
set fixed_workdays = array[1,2,3,4]::smallint[], updated_at = now()
where btrim(name) in ('란', '프엉 안')
  and coalesce(array_length(fixed_workdays, 1), 0) = 0;

update public.employees
set fixed_workdays = array[5,6,7]::smallint[], updated_at = now()
where btrim(name) = '투안'
  and coalesce(array_length(fixed_workdays, 1), 0) = 0;
