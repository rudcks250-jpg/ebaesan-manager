import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { AttendanceManagementPage } from '@/features/attendance/AttendanceManagementPage';
import { AttendanceRequestPage } from '@/features/attendance/AttendanceRequestPage';
import { LeaveRequestPage } from '@/features/leave/LeaveRequestPage';

export function AttendancePage() {
  const { effectiveRole, effectiveEmployeeId } = useAuth();
  const isAdmin = effectiveRole === 'admin';
  return (
    <Layout title={isAdmin ? '출근관리' : '출근 신청'} wide={isAdmin}>
      {isAdmin ? <AttendanceManagementPage /> : (
        <div className="space-y-5">
          <AttendanceRequestPage employeeId={effectiveEmployeeId!} />
          <details className="rounded-card border border-border bg-white p-5 shadow-premium">
            <summary className="cursor-pointer font-bold">내 월차 및 기존 휴무 기록</summary>
            <p className="my-4 text-xs text-ink-soft">월차와 기존 휴무 기록은 출근 신청과 분리해 그대로 보존합니다.</p>
            <LeaveRequestPage employeeId={effectiveEmployeeId!} monthlyOnly />
          </details>
        </div>
      )}
    </Layout>
  );
}
