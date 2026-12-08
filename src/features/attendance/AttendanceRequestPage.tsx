import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { useToast } from '@/components/common/Toast';
import { WeekdaySelector } from '@/features/attendance/WeekdaySelector';
import { attendanceApplicationService } from '@/services/attendanceApplicationService';
import { employeeService } from '@/services/employeeService';
import { addWeeks, formatDate, formatFullKoreanDate, getMondayOfWeek, getWeekDates, getWeekdayLabel, parseDate, todayKstStr } from '@/utils/date';
import type { AttendanceApplication, AttendanceApplicationWeek, Employee } from '@/data/types';
import { CalendarCheck2, CheckCircle2, Clock3, LockKeyhole } from 'lucide-react';

function nextWeekStartKst(): string {
  return formatDate(addWeeks(getMondayOfWeek(parseDate(todayKstStr())), 1));
}

export function AttendanceRequestPage({ employeeId }: { employeeId: string }) {
  const { showToast } = useToast();
  const weekStart = useMemo(nextWeekStartKst, []);
  const dates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const [employee, setEmployee] = useState<Employee>();
  const [application, setApplication] = useState<AttendanceApplication>();
  const [settings, setSettings] = useState<AttendanceApplicationWeek>();
  const [selected, setSelected] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      employeeService.get(employeeId),
      attendanceApplicationService.getMine(employeeId, weekStart),
      attendanceApplicationService.getWeekSettings(weekStart),
    ]).then(([nextEmployee, nextApplication, nextSettings]) => {
      if (cancelled) return;
      setEmployee(nextEmployee);
      setApplication(nextApplication);
      setSettings(nextSettings);
      setSelected(nextApplication?.selectedWeekdays ?? nextEmployee?.fixedWorkdays ?? []);
      setNote(nextApplication?.note ?? '');
    }).catch(() => showToast('출근 신청 정보를 불러오지 못했습니다.', 'error')).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [employeeId, showToast, weekStart]);

  const submit = async () => {
    if (settings?.isClosed) return;
    try {
      setSaving(true);
      const saved = await attendanceApplicationService.submit({ employeeId, weekStartDate: weekStart, selectedWeekdays: selected, note });
      setApplication(saved);
      showToast(selected.length ? `${selected.length}일 출근 신청을 저장했습니다.` : '0일 출근 신청을 제출했습니다.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : '신청 저장에 실패했습니다.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Card><p className="py-8 text-center text-sm text-ink-soft">불러오는 중...</p></Card>;

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-brand-red">한국 시간 기준 차주</p>
            <h2 className="mt-1 text-xl font-bold text-ink">{formatFullKoreanDate(weekStart)} ~ {formatFullKoreanDate(dates[6])}</h2>
          </div>
          <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${settings?.isClosed ? 'bg-status-rejected-bg text-status-rejected' : 'bg-status-working-bg text-status-working'}`}>
            {settings?.isClosed ? <LockKeyhole size={13} /> : <Clock3 size={13} />}
            {settings?.isClosed ? '신청 마감' : '신청 가능'}
          </span>
        </div>
        <div className="mt-5">
          <WeekdaySelector selected={selected} fixed={employee?.fixedWorkdays ?? []} disabled={settings?.isClosed} onChange={setSelected} />
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <div className="rounded-2xl bg-brand-beige-light p-3"><p className="text-[11px] font-bold text-ink-faint">고정 근무일</p><p className="mt-1 font-bold">{employee?.fixedWorkdays?.length ? employee.fixedWorkdays.map((day) => getWeekdayLabel(dates[day - 1])).join(', ') : '없음'}</p></div>
          <div className="rounded-2xl bg-brand-beige-light p-3"><p className="text-[11px] font-bold text-ink-faint">신청 일수</p><p className="mt-1 font-bold">{selected.length}일</p></div>
          <div className="rounded-2xl bg-brand-beige-light p-3"><p className="text-[11px] font-bold text-ink-faint">제출 상태</p><p className="mt-1 font-bold">{application ? '신청 완료' : '미신청'}</p></div>
        </div>
        <div className="mt-4">
          <Input label="특이사항" value={note} disabled={settings?.isClosed} onChange={(event) => setNote(event.target.value)} placeholder="스케줄 편성 시 참고할 내용" />
        </div>
        {!application && <p className="mb-3 flex items-center gap-1.5 text-xs text-ink-soft"><CalendarCheck2 size={14} />요일을 선택해도 아래 버튼으로 직접 제출해야 신청이 완료됩니다.</p>}
        <Button fullWidth disabled={saving || settings?.isClosed} onClick={() => void submit()}>
          {saving ? '저장 중...' : application ? '출근 신청 수정' : '출근 신청 제출'}
        </Button>
      </Card>
      {application && <Card><p className="flex items-center gap-2 text-sm font-bold text-status-working"><CheckCircle2 size={18} />{application.submittedAt ? new Date(application.submittedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) : ''} 제출 완료</p></Card>}
    </div>
  );
}
