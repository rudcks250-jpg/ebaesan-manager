import { supabase } from '@/lib/supabaseClient';
import type { AttendanceApplication, AttendanceApplicationWeek } from '@/data/types';

const DEFAULT_REQUIRED_COUNTS: Record<number, number> = { 1: 7, 2: 7, 3: 7, 4: 7, 5: 8, 6: 7, 7: 7 };

function mapApplication(row: any): AttendanceApplication {
  return {
    id: row.id,
    employeeId: row.employee_id,
    weekStartDate: row.week_start_date,
    selectedWeekdays: Array.isArray(row.selected_weekdays) ? row.selected_weekdays.map(Number) : [],
    note: row.note ?? undefined,
    submittedAt: row.submitted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapWeek(row: any, weekStartDate: string): AttendanceApplicationWeek {
  const raw = row?.required_counts ?? {};
  return {
    weekStartDate,
    requiredCounts: Object.fromEntries(
      Array.from({ length: 7 }, (_, index) => {
        const weekday = index + 1;
        return [weekday, Number(raw[String(weekday)] ?? DEFAULT_REQUIRED_COUNTS[weekday])];
      }),
    ),
    isClosed: row?.is_closed ?? false,
    closedAt: row?.closed_at ?? undefined,
    closedBy: row?.closed_by ?? undefined,
    updatedAt: row?.updated_at ?? '',
  };
}

export const attendanceApplicationRepository = {
  async findByEmployee(employeeId: string): Promise<AttendanceApplication[]> {
    const { data, error } = await supabase
      .from('attendance_applications')
      .select('*')
      .eq('employee_id', employeeId)
      .order('week_start_date', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapApplication);
  },

  async findWeek(weekStartDate: string): Promise<AttendanceApplication[]> {
    const { data, error } = await supabase
      .from('attendance_applications')
      .select('*')
      .eq('week_start_date', weekStartDate)
      .order('submitted_at');
    if (error) throw error;
    return (data ?? []).map(mapApplication);
  },

  async findMine(employeeId: string, weekStartDate: string): Promise<AttendanceApplication | undefined> {
    const { data, error } = await supabase
      .from('attendance_applications')
      .select('*')
      .eq('employee_id', employeeId)
      .eq('week_start_date', weekStartDate)
      .maybeSingle();
    if (error) throw error;
    return data ? mapApplication(data) : undefined;
  },

  async save(input: { employeeId: string; weekStartDate: string; selectedWeekdays: number[]; note?: string }): Promise<AttendanceApplication> {
    const { data, error } = await supabase
      .from('attendance_applications')
      .upsert({
        employee_id: input.employeeId,
        week_start_date: input.weekStartDate,
        selected_weekdays: [...new Set(input.selectedWeekdays)].sort((a, b) => a - b),
        note: input.note?.trim() || null,
        submitted_at: new Date().toISOString(),
      }, { onConflict: 'employee_id,week_start_date' })
      .select()
      .single();
    if (error) throw error;
    return mapApplication(data);
  },

  async getWeekSettings(weekStartDate: string): Promise<AttendanceApplicationWeek> {
    const { data, error } = await supabase
      .from('attendance_application_weeks')
      .select('*')
      .eq('week_start_date', weekStartDate)
      .maybeSingle();
    if (error) throw error;
    return mapWeek(data, weekStartDate);
  },

  async saveWeekSettings(input: { weekStartDate: string; requiredCounts: Record<number, number>; isClosed: boolean; adminId: string }): Promise<AttendanceApplicationWeek> {
    const { data, error } = await supabase
      .from('attendance_application_weeks')
      .upsert({
        week_start_date: input.weekStartDate,
        required_counts: Object.fromEntries(Object.entries(input.requiredCounts).map(([key, value]) => [key, Math.max(0, Number(value) || 0)])),
        is_closed: input.isClosed,
        closed_at: input.isClosed ? new Date().toISOString() : null,
        closed_by: input.isClosed ? input.adminId : null,
      }, { onConflict: 'week_start_date' })
      .select()
      .single();
    if (error) throw error;
    return mapWeek(data, input.weekStartDate);
  },
};

export { DEFAULT_REQUIRED_COUNTS };
