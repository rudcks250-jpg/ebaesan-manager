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
import { CalendarCheck2, CheckCircle2, Clock3, LockKeyhole, ShieldCheck } from 'lucide-react';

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
  const [fixedSelection, setFixedSelection] = useState<number[]>([]);
  const [showFixedConfirm, setShowFixedConfirm] = useState(false);
  const [fixedConfirmChecked, setFixedConfirmChecked] = useState(false);
  const [savingFixed, setSavingFixed] = useState(false);
  const [activeTab, setActiveTab] = useState<'application' | 'fixedOff'>('application');

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      employeeService.get(employeeId),
      attendanceApplicationService.getMine(employeeId, weekStart),
      attendanceApplicationService.getWeekSettings(weekStart),
    ]).then(([nextEmployee, nextApplication, nextSettings]) => {
      if (cancelled) return;
      setEmployee(nextEmployee);
      setFixedSelection(nextEmployee?.fixedWorkdays ?? []);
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

  const fixedWorkdaysLocked = Boolean(employee?.fixedWorkdaysConfirmedAt || employee?.fixedWorkdays?.length);

  const confirmFixedWorkdays = async () => {
    if (!fixedConfirmChecked || fixedSelection.length === 0) return;
    try {
      setSavingFixed(true);
      const saved = await employeeService.confirmOwnFixedWorkdays(fixedSelection);
      setEmployee(saved);
      setSelected((current) => current.length ? current : (saved.fixedWorkdays ?? []));
      setShowFixedConfirm(false);
      setFixedConfirmChecked(false);
      showToast('고정 근무일을 확정했습니다. 이후 변경은 관리자에게 문의해주세요.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : '고정 근무일 저장에 실패했습니다.', 'error');
    } finally {
      setSavingFixed(false);
    }
  };

  if (loading) return <Card><p className="py-8 text-center text-sm text-ink-soft">불러오는 중...</p></Card>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 rounded-2xl bg-brand-beige-light p-1" role="tablist" aria-label="출근 신청 메뉴">
        <button type="button" role="tab" aria-selected={activeTab === 'application'} onClick={() => setActiveTab('application')} className={`min-h-11 rounded-xl px-3 text-sm font-bold transition ${activeTab === 'application' ? 'bg-white text-ink shadow-sm' : 'text-ink-soft'}`}>차주 출근 신청</button>
        <button type="button" role="tab" aria-selected={activeTab === 'fixedOff'} onClick={() => setActiveTab('fixedOff')} className={`min-h-11 rounded-xl px-3 text-sm font-bold transition ${activeTab === 'fixedOff' ? 'bg-white text-ink shadow-sm' : 'text-ink-soft'}`}>고정 휴무 정하기</button>
      </div>
      <div className={activeTab === 'application' ? 'space-y-4' : 'hidden'} role="tabpanel">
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
      <div className={activeTab === 'fixedOff' ? '' : 'hidden'} role="tabpanel">
      <Card>
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 shrink-0 text-brand-red" size={22} />
          <div>
            <h2 className="font-bold text-ink">고정 휴무 정하기</h2>
            <p className="mt-1 text-xs leading-5 text-ink-soft">매주 고정으로 근무하는 요일을 선택해주세요. 선택하지 않은 요일은 고정 휴무일로 표시됩니다.</p>
          </div>
        </div>
        {fixedWorkdaysLocked ? (
          <div className="mt-4 rounded-2xl bg-brand-beige-light p-4">
            <p className="text-xs font-bold text-ink-faint">확정된 고정 근무일</p>
            <p className="mt-1 font-bold text-ink">{employee?.fixedWorkdays?.map((day) => getWeekdayLabel(dates[day - 1])).join(', ') || '없음'}</p>
            <p className="mt-3 text-xs font-semibold leading-5 text-brand-red">고정 근무일은 직원이 직접 수정할 수 없습니다. 변경이 필요하면 관리자에게 이야기해주세요.</p>
          </div>
        ) : (
          <>
            <div className="mt-4"><WeekdaySelector selected={fixedSelection} fixed={[]} onChange={setFixedSelection} /></div>
            <p className="mt-3 text-xs leading-5 text-ink-soft">한 번 확정하면 직접 변경할 수 없습니다. 선택한 요일을 꼭 다시 확인해주세요.</p>
            <div className="mt-4"><Button fullWidth disabled={fixedSelection.length === 0} onClick={() => setShowFixedConfirm(true)}>고정 근무일 확인</Button></div>
          </>
        )}
      </Card>
      </div>
      {showFixedConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-labelledby="fixed-workdays-title">
          <div className="w-full max-w-md rounded-card bg-white p-5 shadow-premium">
            <h2 id="fixed-workdays-title" className="text-lg font-bold text-ink">고정 근무일을 확정할까요?</h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">선택한 고정 근무일은 <strong className="text-ink">{fixedSelection.map((day) => getWeekdayLabel(dates[day - 1])).join(', ')}</strong>입니다.</p>
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl bg-brand-beige-light p-4 text-sm leading-5">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-red" checked={fixedConfirmChecked} onChange={(event) => setFixedConfirmChecked(event.target.checked)} />
              <span>확정 후에는 직접 수정할 수 없으며, 변경하려면 관리자에게 요청해야 한다는 내용을 확인했습니다.</span>
            </label>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button variant="secondary" disabled={savingFixed} onClick={() => { setShowFixedConfirm(false); setFixedConfirmChecked(false); }}>다시 선택</Button>
              <Button disabled={!fixedConfirmChecked || savingFixed} onClick={() => void confirmFixedWorkdays()}>{savingFixed ? '확정 중...' : '최종 확정'}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
