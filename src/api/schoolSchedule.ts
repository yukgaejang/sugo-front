import { USE_MOCK, request, type ApiResponse } from "./client";

/* =========================================================
   학사일정 (나이스에서 가져온 우리 학교 일정) - 학생 / 선생님 메인 달력에 같이 보임
   GET /api/school-schedules?year=2027&month=1
   - 여러 날 이어지는 일정은 날짜마다 한 건씩 옴, 토요휴업일은 빠져 있음
   - 서버 인증키가 없거나 나이스 장애면 424 → 달력에서 학사일정만 빠짐
========================================================= */

export type SchoolSchedule = {
  date: string; // "YYYY-MM-DD"
  title: string; // "졸업식"
  grades: number[]; // 해당 학년 ([1, 2, 3])
  holiday: boolean; // 학교에 가지 않는 날 (공휴일, 방학 등)
};

// 더미 데이터: 실제 학교 일정 모양 그대로 몇 달치
const MOCK_SCHEDULES: SchoolSchedule[] = [
  ...["2026-12-02", "2026-12-03", "2026-12-04"].map((date) => ({ date, title: "소프트웨이브 박람회 참가", grades: [1, 2, 3], holiday: false })),
  ...["2026-12-17", "2026-12-18"].map((date) => ({ date, title: "2학기 2차 지필평가", grades: [1, 2, 3], holiday: false })),
  { date: "2026-12-25", title: "기독탄신일", grades: [1, 2, 3], holiday: true },
  { date: "2027-01-01", title: "신정", grades: [1, 2, 3], holiday: true },
  { date: "2027-01-08", title: "졸업식", grades: [3], holiday: false },
  { date: "2027-01-08", title: "종업식", grades: [1, 2], holiday: false },
  ...Array.from({ length: 21 }, (_, i) => `2027-01-${String(i + 11).padStart(2, "0")}`)
    .filter((date) => ![0, 6].includes(new Date(`${date}T00:00`).getDay()))
    .map((date) => ({ date, title: "겨울방학", grades: [1, 2, 3], holiday: true })),
  { date: "2027-03-02", title: "입학식", grades: [1], holiday: false },
  { date: "2027-03-02", title: "개학식", grades: [2, 3], holiday: false },
];

const pad = (n: number) => String(n).padStart(2, "0");

// 한 번 받은 달은 다시 부르지 않음 (달을 왔다 갔다 해도 요청 한 번), 실패하면 다음에 다시 시도
// 새로고침 전까지 그대로라 학교가 중간에 일정을 바꾸면 늦게 반영됨 (학사일정은 자주 안 바뀌어서 일부러 이렇게 둠)
const cache = new Map<string, Promise<SchoolSchedule[]>>();

export const getSchoolSchedules = (year: number, month: number): Promise<SchoolSchedule[]> => {
  const key = `${year}-${pad(month)}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const loading = (
    USE_MOCK
      ? Promise.resolve(MOCK_SCHEDULES.filter((s) => s.date.startsWith(key)))
      : request<ApiResponse<SchoolSchedule[]>>("GET", `/api/school-schedules?year=${year}&month=${month}`).then(
          (res) => res.data ?? []
        )
  ).catch((e: unknown) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, loading);
  return loading;
};
