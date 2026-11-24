import { request, type ApiResponse } from "./client";
import type { ClassInfo } from "./student";
import type {
  AssessmentBody,
  CreateRoomBody,
  Submission,
  TeacherAssessment,
  TeacherRoom,
} from "./teacher";
import { toDateTimeInput } from "../utils/date";

/* =========================================================
   선생님 화면 API - 실제 서버 버전 (teacher.ts에서 TEACHER_USE_MOCK이 false일 때 사용)

   백엔드 명세: {VITE_API_BASE_URL}/swagger-ui/index.html  (Sugo API v0.1.0)
   - 서버 응답(Server* 타입)을 화면이 쓰는 모양(TeacherRoom 등)으로 바꿔서 돌려줌
     → 화면 코드는 목업일 때와 똑같이 res.data를 씀
   - 백엔드에 아직 없는 API는 notReady()로 알기 쉬운 오류를 냄
     (백엔드가 추가하면 그 함수만 채우면 됨, 목록은 맨 아래)
========================================================= */

/* =========================
   서버 응답 / 요청 모양 (명세 그대로)
========================= */

type ServerClassroom = {
  id: number;
  name: string; // 방 만들기에서 "2학년 1반 수학"처럼 보냄
  inviteCode: string;
  teacherId: number;
  teacherName: string;
  createdAt: string;
};

type ServerClassroomOverview = {
  classroom: ServerClassroom;
  notices: unknown[];
  ongoingAssessments: ServerAssessment[];
};

type ServerAssessment = {
  id: number;
  classroomId: number;
  classroomName: string;
  createdById: number;
  createdByName: string;
  subject: string;
  title: string;
  content: string | null;
  dueDate: string; // LocalDateTime "2026-11-27T23:59:00" (시간대 없음 = 한국 시간)
  targetClassNames: string[];
  createdAt: string;
};

type ServerSubmission = {
  id: number;
  assessmentId: number;
  assessmentTitle: string;
  studentId: number;
  studentName: string;
  linkUrl: string | null;
  memo: string | null;
  status: "DRAFT" | "SUBMITTED";
  score: number | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type ServerSubmissionStats = {
  assessmentId: number;
  submittedCount: number;
  totalStudents: number;
  submissionRatio: string;
};

/* =========================
   변환 도우미
========================= */

// 감싸지 않은 응답도 client.request가 { success, data }로 맞춰주므로 data만 바꿔서 다시 감쌈
const mapData = <S, T>(res: ApiResponse<S>, fn: (data: S) => T): ApiResponse<T> => ({
  ...res,
  data: fn(res.data),
});

// 서버 날짜(시간대 없는 한국 시간 또는 ISO) → 화면에서 쓰는 ISO 문자열
const toIso = (serverDate: string | null) =>
  serverDate ? new Date(serverDate).toISOString() : new Date(0).toISOString();

// 화면 ISO → 서버 LocalDateTime "YYYY-MM-DDTHH:mm:00" (브라우저 시간 기준)
const toServerDate = (iso: string) => `${toDateTimeInput(iso)}:00`;

// "2학년 1반 수학" → { className: "2학년 1반", subject: "수학" } (형식이 다르면 이름 그대로)
const splitClassroomName = (name: string) => {
  const match = name.match(/^(\d+학년\s*\d+반)\s+(.+)$/);
  return match ? { className: match[1], subject: match[2] } : { className: name, subject: "" };
};

const toTeacherRoom = (c: ServerClassroom, openCount: number | null = null): TeacherRoom => ({
  roomId: c.id,
  title: c.name,
  ...splitClassroomName(c.name),
  studentCount: null, // ⚠️ 서버 응답에 학생 수가 없음
  openCount,
  inviteCode: c.inviteCode,
});

type Counts = Pick<TeacherAssessment, "totalCount" | "submittedCount" | "gradedCount">;
const NO_COUNTS: Counts = { totalCount: 0, submittedCount: 0, gradedCount: 0 };

const toTeacherAssessment = (a: ServerAssessment, counts: Counts = NO_COUNTS): TeacherAssessment => ({
  assessmentId: a.id,
  roomId: a.classroomId,
  className: splitClassroomName(a.classroomName ?? "").className,
  subject: a.subject,
  title: a.title,
  description: a.content ?? "",
  dueAt: toIso(a.dueDate),
  ...counts,
});

const toSubmission = (s: ServerSubmission): Submission => ({
  submissionId: s.id,
  studentName: s.studentName,
  link: s.linkUrl,
  fileName: null, // 서버는 링크 / 메모만 받음 (파일 업로드 없음)
  fileUrl: null,
  submittedAt: toIso(s.submittedAt ?? s.updatedAt),
  score: s.score,
});

// 임시 저장(DRAFT)은 채점 대상이 아님
const isSubmitted = (s: ServerSubmission) => s.status === "SUBMITTED";

const notReady = (feature: string): never => {
  throw new Error(`${feature} 기능은 아직 서버에 준비되지 않았어요`);
};

/* =========================
   제출 / 채점 현황
   - 제출 수 / 반 학생 수: GET /api/submissions/assessment/{id}/stats
   - 채점 완료 수: 제출 목록에서 점수가 있는 것 (stats에 없어서 목록을 같이 받음)
========================= */

const fetchSubmissions = (assessmentId: number) =>
  request<ApiResponse<ServerSubmission[]>>("GET", `/api/submissions/assessment/${assessmentId}`);

const fetchCounts = async (assessmentId: number): Promise<Counts> => {
  const [stats, list] = await Promise.all([
    request<ApiResponse<ServerSubmissionStats>>("GET", `/api/submissions/assessment/${assessmentId}/stats`),
    fetchSubmissions(assessmentId),
  ]);
  const submitted = list.data.filter(isSubmitted);
  return {
    totalCount: stats.data.totalStudents,
    submittedCount: submitted.length,
    gradedCount: submitted.filter((s) => s.score !== null).length,
  };
};

const withCounts = async (list: ServerAssessment[]) =>
  Promise.all(list.map(async (a) => toTeacherAssessment(a, await fetchCounts(a.id))));

/* =========================
   수행평가 모으기
   - 진행중: GET /api/assessments/classroom/{id}/ongoing (방마다)
   - 종료된 것: ⚠️ 방별 전체 목록 API가 없어서 달력 API로 지난달~다음달만 가져옴
     GET /api/assessments/calendar?year&month
========================= */

const fetchMyClassrooms = () => request<ApiResponse<ServerClassroom[]>>("GET", "/api/classrooms/my");

const fetchOngoing = (classroomId: number) =>
  request<ApiResponse<ServerAssessment[]>>("GET", `/api/assessments/classroom/${classroomId}/ongoing`);

const fetchCalendarAround = async () => {
  const now = new Date();
  const months = [-1, 0, 1].map((diff) => new Date(now.getFullYear(), now.getMonth() + diff, 1));
  const results = await Promise.all(
    months.map((m) =>
      request<ApiResponse<ServerAssessment[]>>(
        "GET",
        `/api/assessments/calendar?year=${m.getFullYear()}&month=${m.getMonth() + 1}`
      )
    )
  );
  return results.flatMap((r) => r.data);
};

const uniqueById = (list: ServerAssessment[]) => [...new Map(list.map((a) => [a.id, a])).values()];

/* =========================
   내 클래스 / 방
========================= */

export const getTeacherRooms = async (): Promise<ApiResponse<TeacherRoom[]>> => {
  const res = await fetchMyClassrooms();
  // 진행중 수행평가 수는 방마다 진행중 목록을 받아서 셈
  const ongoing = await Promise.all(res.data.map((c) => fetchOngoing(c.id)));
  return mapData(res, (list) => list.map((c, i) => toTeacherRoom(c, ongoing[i].data.length)));
};

export const getTeacherRoom = async (roomId: number): Promise<ApiResponse<TeacherRoom>> => {
  const res = await request<ApiResponse<ServerClassroomOverview>>("GET", `/api/classrooms/${roomId}/overview`);
  return mapData(res, (o) => toTeacherRoom(o.classroom, o.ongoingAssessments.length));
};

// 서버는 방 이름 하나만 받음 → "2학년 1반 수학"으로 합쳐서 보냄
export const createRoom = async (body: CreateRoomBody): Promise<ApiResponse<TeacherRoom>> => {
  const name = `${body.grade}학년 ${body.classNum}반 ${body.subject}`;
  const res = await request<ApiResponse<ServerClassroom>>("POST", "/api/classrooms", { name });
  return mapData(res, (c) => ({ ...toTeacherRoom(c, 0), studentCount: 0 }));
};

export const deleteRoom = async (roomId: number): Promise<ApiResponse<null>> => {
  void roomId;
  return notReady("방 삭제");
};

// ⚠️ 초대 코드로 방을 미리 확인하는 API가 없음 (참여는 바로 가능)
export const findTeacherClassByCode = async (code: string): Promise<ApiResponse<ClassInfo>> => {
  void code;
  return notReady("초대 코드 확인");
};

export const joinRoomAsTeacher = async (inviteCode: string): Promise<ApiResponse<TeacherRoom>> => {
  const res = await request<ApiResponse<ServerClassroom>>("POST", "/api/classrooms/join", { inviteCode });
  return mapData(res, (c) => toTeacherRoom(c));
};

/* =========================
   수행평가
========================= */

// 메인 달력 / 채점 대기: 내 방들의 진행중 + 지난달~다음달 수행평가
export const getTeacherAssessments = async (): Promise<ApiResponse<TeacherAssessment[]>> => {
  const rooms = await fetchMyClassrooms();
  const roomIds = new Set(rooms.data.map((c) => c.id));
  const [ongoing, calendar] = await Promise.all([
    Promise.all(rooms.data.map((c) => fetchOngoing(c.id))),
    fetchCalendarAround(),
  ]);
  const list = uniqueById([...ongoing.flatMap((r) => r.data), ...calendar]).filter((a) =>
    roomIds.has(a.classroomId)
  );
  return { ...rooms, data: await withCounts(list) };
};

// 방 하나: 진행중 + 지난달~다음달 중 이 방 것
export const getRoomAssessments = async (roomId: number): Promise<ApiResponse<TeacherAssessment[]>> => {
  const [ongoing, calendar] = await Promise.all([fetchOngoing(roomId), fetchCalendarAround()]);
  const list = uniqueById([...ongoing.data, ...calendar.filter((a) => a.classroomId === roomId)]);
  return { ...ongoing, data: await withCounts(list) };
};

export const getAssessment = async (assessmentId: number): Promise<ApiResponse<TeacherAssessment>> => {
  const [res, counts] = await Promise.all([
    request<ApiResponse<ServerAssessment>>("GET", `/api/assessments/${assessmentId}`),
    fetchCounts(assessmentId),
  ]);
  return mapData(res, (a) => toTeacherAssessment(a, counts));
};

const toServerAssessmentBody = (body: AssessmentBody) => ({
  subject: body.subject,
  title: body.title,
  content: body.description,
  dueDate: toServerDate(body.dueAt),
});

export const createAssessment = async (
  roomIds: number[],
  body: AssessmentBody
): Promise<ApiResponse<TeacherAssessment[]>> => {
  const res = await request<ApiResponse<ServerAssessment[]>>("POST", "/api/assessments", {
    classroomIds: roomIds,
    ...toServerAssessmentBody(body),
  });
  return mapData(res, (list) => list.map((a) => toTeacherAssessment(a)));
};

export const updateAssessment = async (
  assessmentId: number,
  body: AssessmentBody
): Promise<ApiResponse<TeacherAssessment>> => {
  const res = await request<ApiResponse<ServerAssessment>>(
    "PUT",
    `/api/assessments/${assessmentId}`,
    toServerAssessmentBody(body)
  );
  return mapData(res, (a) => toTeacherAssessment(a));
};

/* =========================
   채점
========================= */

// 최종 제출(SUBMITTED)만, 제출한 순
export const getSubmissions = async (assessmentId: number): Promise<ApiResponse<Submission[]>> => {
  const res = await fetchSubmissions(assessmentId);
  return mapData(res, (list) =>
    list
      .filter(isSubmitted)
      .map(toSubmission)
      .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
  );
};

export const gradeSubmission = async (submissionId: number, score: number): Promise<ApiResponse<Submission>> => {
  const res = await request<ApiResponse<ServerSubmission>>("PUT", `/api/submissions/${submissionId}/score`, {
    score,
  });
  return mapData(res, toSubmission);
};

/* =========================================================
   ⚠️ 백엔드에 요청할 것 (지금은 아래처럼 처리 중)
   - 방 삭제 API 없음                       → deleteRoom: 준비 중 오류
   - 초대 코드로 방 미리보기 API 없음          → findTeacherClassByCode: 준비 중 오류
   - 학급 응답에 학생 수 없음                  → studentCount: null (화면에 "-")
   - 방별 수행평가 전체 목록 API 없음 (진행중만) → 달력 API로 지난달~다음달만 보충
   - 제출 통계에 채점 완료 수 없음              → 제출 목록을 같이 받아서 셈
   - Q&A가 방 단위가 아니라 수행평가 단위(댓글)   → 선생님 방 Q&A는 서버 연동 전 (빈 목록)
   - 토큰이 없을 때 401 대신 403                → client.ts에서 Spring 기본 403도 로그인 만료로 처리
========================================================= */
