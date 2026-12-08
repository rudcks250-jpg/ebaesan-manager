import { attendanceApplicationRepository } from '@/repositories/attendanceApplicationRepository';

export const attendanceApplicationService = {
  listWeek: attendanceApplicationRepository.findWeek,
  listMine: attendanceApplicationRepository.findByEmployee,
  getMine: attendanceApplicationRepository.findMine,
  getWeekSettings: attendanceApplicationRepository.getWeekSettings,
  saveWeekSettings: attendanceApplicationRepository.saveWeekSettings,

  async submit(input: { employeeId: string; weekStartDate: string; selectedWeekdays: number[]; note?: string }) {
    const settings = await attendanceApplicationRepository.getWeekSettings(input.weekStartDate);
    if (settings.isClosed) throw new Error('이미 마감된 주차입니다.');
    return attendanceApplicationRepository.save(input);
  },

  saveAsAdmin: attendanceApplicationRepository.save,
};
