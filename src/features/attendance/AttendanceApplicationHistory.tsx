import { useEffect, useState } from 'react';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { attendanceApplicationService } from '@/services/attendanceApplicationService';
import { formatDateTimeKo, formatFullKoreanDate, getWeekDates } from '@/utils/date';
import type { AttendanceApplication } from '@/data/types';
import { CalendarCheck2 } from 'lucide-react';

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

export function AttendanceApplicationHistory({ employeeId }: { employeeId: string }) {
  const [items, setItems] = useState<AttendanceApplication[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    attendanceApplicationService.listMine(employeeId)
      .then((next) => { if (!cancelled) setItems(next); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [employeeId]);

  if (loading) return <p className="py-5 text-center text-sm text-ink-soft">기록을 불러오는 중...</p>;
  if (items.length === 0) return <EmptyState icon="🗓" title="제출한 출근 신청이 없습니다" />;

  return (
    <div className="space-y-2">
      {items.map((item) => {
        const dates = getWeekDates(item.weekStartDate);
        return (
          <Card key={item.id} padded={false} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-ink"><CalendarCheck2 size={16} className="text-brand-red" />{formatFullKoreanDate(item.weekStartDate)} ~ {formatFullKoreanDate(dates[6])}</p>
                <p className="mt-2 text-sm text-ink-soft">신청 요일: <strong className="text-ink">{item.selectedWeekdays.length ? item.selectedWeekdays.map((day) => WEEKDAYS[day - 1]).join(', ') : '신청 없음 (0일)'}</strong></p>
                {item.note && <p className="mt-1 text-xs text-ink-soft">특이사항: {item.note}</p>}
              </div>
              <span className="shrink-0 rounded-full bg-status-working-bg px-2.5 py-1 text-[11px] font-bold text-status-working">{item.selectedWeekdays.length}일</span>
            </div>
            <p className="mt-3 text-[11px] text-ink-faint">제출 {formatDateTimeKo(item.submittedAt)}</p>
          </Card>
        );
      })}
    </div>
  );
}
