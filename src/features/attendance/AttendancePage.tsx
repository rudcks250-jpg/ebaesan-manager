import { useEffect, useState } from 'react';
import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { AttendanceManagementPage } from '@/features/attendance/AttendanceManagementPage';
import { AttendanceRequestPage } from '@/features/attendance/AttendanceRequestPage';
import { AttendanceApplicationHistory } from '@/features/attendance/AttendanceApplicationHistory';
import { LeaveRequestPage } from '@/features/leave/LeaveRequestPage';
import { employeeService } from '@/services/employeeService';

export function AttendancePage() {
  const { effectiveRole, effectiveEmployeeId } = useAuth();
  const isAdmin = effectiveRole === 'admin';
  const [employeeName, setEmployeeName] = useState<string>();
  useEffect(() => {
    if (!effectiveEmployeeId || isAdmin) return;
    employeeService.get(effectiveEmployeeId).then((employee) => setEmployeeName(employee?.name ?? ''));
  }, [effectiveEmployeeId, isAdmin]);
  const canUseMonthlyLeave = employeeName === '김경재' || employeeName === '김하은';
  return (
    <Layout title={isAdmin ? '출근관리' : '출근 신청'} wide={isAdmin}>
      {isAdmin ? <AttendanceManagementPage /> : (
        <div className="space-y-5">
          <AttendanceRequestPage employeeId={effectiveEmployeeId!} />
          {employeeName && (canUseMonthlyLeave ? (
            <details className="rounded-card border border-border bg-white p-5 shadow-premium">
              <summary className="cursor-pointer font-bold">내 월차 및 기존 휴무 기록</summary>
              <p className="my-4 text-xs text-ink-soft">월차 신청과 월차 사용 기록을 확인할 수 있습니다.</p>
              <LeaveRequestPage employeeId={effectiveEmployeeId!} monthlyOnly />
            </details>
          ) : (
            <details className="rounded-card border border-border bg-white p-5 shadow-premium">
              <summary className="cursor-pointer font-bold">내 출근 신청 기록</summary>
              <p className="my-4 text-xs text-ink-soft">주차별로 제출한 출근 가능 요일과 특이사항을 확인할 수 있습니다.</p>
              <AttendanceApplicationHistory employeeId={effectiveEmployeeId!} />
            </details>
          ))}
        </div>
      )}
    </Layout>
  );
}
