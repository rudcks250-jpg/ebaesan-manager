import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { useToast } from '@/components/common/Toast';
import { useAuth } from '@/contexts/AuthContext';
import { LeaveApprovalPage } from '@/features/leave/LeaveApprovalPage';
import { attendanceApplicationService } from '@/services/attendanceApplicationService';
import { employeeService } from '@/services/employeeService';
import { addWeeks, formatDate, formatDateTimeKo, formatFullKoreanDate, getMondayOfWeek, getWeekDates, parseDate, todayKstStr, WEEKDAY_LABELS_KO } from '@/utils/date';
import type { AttendanceApplication, AttendanceApplicationWeek, Employee } from '@/data/types';
import { AlertTriangle, ChevronLeft, ChevronRight, LockKeyhole, RotateCcw, Users } from 'lucide-react';

type Filter = 'all' | 'submitted' | 'missing';

function nextWeekStartKst(): string {
  return formatDate(addWeeks(getMondayOfWeek(parseDate(todayKstStr())), 1));
}

export function AttendanceManagementPage() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const [weekStart, setWeekStart] = useState(nextWeekStartKst);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [applications, setApplications] = useState<AttendanceApplication[]>([]);
  const [settings, setSettings] = useState<AttendanceApplicationWeek>();
  const [filter, setFilter] = useState<Filter>('all');
  const [savingId, setSavingId] = useState<string>();
  const dates = useMemo(() => getWeekDates(weekStart), [weekStart]);

  const load = useCallback(async () => {
    try {
      const [activeEmployees, nextApplications, nextSettings] = await Promise.all([
        employeeService.listActive(),
        attendanceApplicationService.listWeek(weekStart),
        attendanceApplicationService.getWeekSettings(weekStart),
      ]);
      setEmployees(activeEmployees.filter((employee) => employee.role !== 'admin'));
      setApplications(nextApplications);
      setSettings(nextSettings);
    } catch {
      showToast('출근 신청 현황을 불러오지 못했습니다.', 'error');
    }
  }, [showToast, weekStart]);

  useEffect(() => { void load(); }, [load]);

  const byEmployee = useMemo(() => new Map(applications.map((item) => [item.employeeId, item])), [applications]);
  const submitted = employees.filter((employee) => byEmployee.has(employee.id)).length;
  const fixedWorkdaysMissing = employees.filter((employee) => !employee.fixedWorkdaysConfirmedAt && !employee.fixedWorkdays?.length);
  const filtered = employees.filter((employee) => filter === 'all' || (filter === 'submitted' ? byEmployee.has(employee.id) : !byEmployee.has(employee.id)));
  const dailyCounts = Object.fromEntries(Array.from({ length: 7 }, (_, index) => {
    const weekday = index + 1;
    return [weekday, applications.filter((application) => application.selectedWeekdays.includes(weekday)).length];
  }));

  const saveEmployee = async (employee: Employee, weekdays: number[], note?: string) => {
    try {
      setSavingId(employee.id);
      await attendanceApplicationService.saveAsAdmin({ employeeId: employee.id, weekStartDate: weekStart, selectedWeekdays: weekdays, note });
      await load();
      showToast(`${employee.name} 출근 신청을 저장했습니다.`);
    } catch {
      showToast('관리자 수정을 저장하지 못했습니다.', 'error');
    } finally { setSavingId(undefined); }
  };

  const toggleClosed = async () => {
    if (!session || !settings) return;
    try {
      const saved = await attendanceApplicationService.saveWeekSettings({ weekStartDate: weekStart, requiredCounts: settings.requiredCounts, isClosed: !settings.isClosed, adminId: session.employeeId });
      setSettings(saved);
      showToast(saved.isClosed ? '출근 신청을 마감했습니다.' : '출근 신청을 다시 열었습니다.');
    } catch { showToast('마감 상태를 변경하지 못했습니다.', 'error'); }
  };

  const saveRequirements = async () => {
    if (!session || !settings) return;
    try {
      setSettings(await attendanceApplicationService.saveWeekSettings({ weekStartDate: weekStart, requiredCounts: settings.requiredCounts, isClosed: settings.isClosed, adminId: session.employeeId }));
      showToast('요일별 필요 인원을 저장했습니다.');
    } catch { showToast('필요 인원을 저장하지 못했습니다.', 'error'); }
  };

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button className="rounded-xl border border-border p-2 press-scale" onClick={() => setWeekStart(formatDate(addWeeks(parseDate(weekStart), -1)))}><ChevronLeft /></button>
          <div className="text-center"><p className="text-xs font-bold text-brand-red">출근 신청 주차</p><h2 className="font-bold">{formatFullKoreanDate(weekStart)} ~ {formatFullKoreanDate(dates[6])}</h2></div>
          <button className="rounded-xl border border-border p-2 press-scale" onClick={() => setWeekStart(formatDate(addWeeks(parseDate(weekStart), 1)))}><ChevronRight /></button>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['전체 직원', employees.length, 'text-ink'],
          ['신청 완료', submitted, 'text-status-working'],
          ['미신청', employees.length - submitted, 'text-status-rejected'],
          ['완료율', employees.length ? `${Math.round(submitted / employees.length * 100)}%` : '0%', 'text-brand-red'],
        ].map(([label, value, tone]) => <Card key={String(label)}><p className="text-xs font-bold text-ink-faint">{label}</p><p className={`mt-2 text-2xl font-black ${tone}`}>{value}</p></Card>)}
      </div>

      <Card className={fixedWorkdaysMissing.length ? 'border-status-rejected/30 bg-status-rejected-bg' : ''}>
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} className={fixedWorkdaysMissing.length ? 'mt-0.5 shrink-0 text-status-rejected' : 'mt-0.5 shrink-0 text-status-working'} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-ink">고정 출근일 미설정</h3>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${fixedWorkdaysMissing.length ? 'bg-white text-status-rejected' : 'bg-status-working-bg text-status-working'}`}>{fixedWorkdaysMissing.length}명</span>
            </div>
            {fixedWorkdaysMissing.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {fixedWorkdaysMissing.map((employee) => <span key={employee.id} className="rounded-full border border-status-rejected/20 bg-white px-3 py-1.5 text-xs font-bold text-ink">{employee.name}</span>)}
              </div>
            ) : <p className="mt-2 text-xs text-ink-soft">모든 직원이 고정 출근일을 설정했습니다.</p>}
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">{(['all','submitted','missing'] as Filter[]).map((value) => <button key={value} onClick={() => setFilter(value)} className={`rounded-full px-3 py-2 text-xs font-bold ${filter === value ? 'bg-brand-red text-white' : 'bg-brand-beige-light text-ink-soft'}`}>{value === 'all' ? '전체' : value === 'submitted' ? '신청 완료' : '미신청'}</button>)}</div>
          <Button size="sm" variant={settings?.isClosed ? 'secondary' : 'danger'} onClick={() => void toggleClosed()}>{settings?.isClosed ? <><RotateCcw size={14}/>신청 재개</> : <><LockKeyhole size={14}/>신청 마감</>}</Button>
        </div>
      </Card>

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="min-w-[980px] w-full text-sm">
            <thead><tr className="bg-brand-beige-light text-xs text-ink-soft"><th className="p-3 text-left">직원</th>{WEEKDAY_LABELS_KO.map((day) => <th key={day} className="p-3">{day}</th>)}<th className="p-3">신청</th><th className="p-3 text-left">특이사항 / 제출</th></tr></thead>
            <tbody>{filtered.map((employee) => {
              const application = byEmployee.get(employee.id);
              const selected = application?.selectedWeekdays ?? [];
              const fixedMissing = !employee.fixedWorkdaysConfirmedAt && !employee.fixedWorkdays?.length;
              return <tr key={employee.id} className="border-t border-border"><td className="p-3"><b>{employee.name}</b><p className="text-[10px] text-ink-faint">{application ? '신청 완료' : '미신청'}</p>{fixedMissing && <span className="mt-1 inline-flex rounded-full bg-status-rejected-bg px-2 py-0.5 text-[9px] font-bold text-status-rejected">고정 미설정</span>}</td>{Array.from({ length: 7 }, (_, index) => index + 1).map((weekday) => {
                const available = selected.includes(weekday); const fixed = employee.fixedWorkdays?.includes(weekday) ?? false;
                return <td key={weekday} className="p-2 text-center"><button disabled={savingId === employee.id} onClick={() => void saveEmployee(employee, available ? selected.filter((day) => day !== weekday) : [...selected, weekday].sort(), application?.note)} className={`mx-auto min-h-10 w-12 rounded-xl border text-[10px] font-bold ${available ? 'border-status-working bg-status-working-bg text-status-working' : application ? 'border-border bg-white text-ink-faint' : 'border-dashed border-border bg-brand-beige-light text-ink-faint'}`}>{available ? '가능' : application ? '불가' : '미신청'}{fixed && <span className="block text-[8px] text-brand-red">고정</span>}</button></td>;
              })}<td className="p-3 text-center font-bold">{application ? `${selected.length}일` : '-'}</td><td className="p-3 text-xs"><p>{application?.note || '-'}</p><p className="mt-1 text-ink-faint">{application ? formatDateTimeKo(application.submittedAt) : ''}</p></td></tr>;
            })}</tbody>
          </table>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-2"><Users size={18}/><h3 className="font-bold">요일별 신청 인원</h3></div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">{WEEKDAY_LABELS_KO.map((label, index) => {
          const weekday = index + 1; const count = Number(dailyCounts[weekday]); const required = settings?.requiredCounts[weekday] ?? (weekday === 5 ? 8 : 7); const shortage = Math.max(0, required - count);
          return <div key={weekday} className={`rounded-2xl border p-3 ${shortage ? 'border-status-rejected/30 bg-status-rejected-bg' : 'border-border bg-white'}`}><p className="font-bold">{label}요일</p><p className="mt-2 text-xs">신청 {count}명</p><label className="mt-2 block text-[10px] text-ink-faint">필요 인원<input type="number" min="0" value={required} onChange={(event) => setSettings((current) => current ? { ...current, requiredCounts: { ...current.requiredCounts, [weekday]: Number(event.target.value) } } : current)} className="mt-1 w-full rounded-lg bg-brand-beige-light px-2 py-1.5 text-center font-bold" /></label><p className={`mt-2 text-xs font-bold ${shortage ? 'text-status-rejected' : 'text-status-working'}`}>{shortage ? `부족 ${shortage}명` : '충족'}</p></div>;
        })}</div>
        <Button className="mt-4" fullWidth onClick={() => void saveRequirements()}>필요 인원 저장</Button>
      </Card>

      <details className="rounded-card border border-border bg-white p-5 shadow-premium"><summary className="cursor-pointer font-bold">월차 관리 및 기존 월차 기록</summary><p className="my-4 text-xs text-ink-soft">기존 휴무·월차 기록은 출근 신청으로 변환하지 않습니다. 이 영역은 월차만 별도로 관리합니다.</p><LeaveApprovalPage monthlyOnly /></details>
    </div>
  );
}
