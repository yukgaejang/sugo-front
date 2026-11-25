import { request, type ApiResponse } from "./client";
import type { Answer, Question } from "./room";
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
   - 인증 API를 뺀 나머지는 서버가 data만 바로 줌 → client.request가 { success, data }로 감싸줌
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
  studentCount?: number;
  ongoingAssessmentCount?: number;
};

type ServerClassroomOverview = {
  classroom: ServerClassroom;
  notices: unknown[];
  ongoingAssessments: ServerAssessment[];
};

type ServerClassroomPreview = {
  id: number;
  name: string;
  teacherName: string;
  studentCount: number;
  alreadyJoined: boolean;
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

// GET /api/assessments/grading - 내 모든 학급의 수행평가 + 제출 / 채점 현황
type ServerGradingSummary = {
  assessmentId: number;
  classroomId: number;
  classroomName: string;
  subject: string;
  title: string;
  dueDate: string;
  totalStudents: number;
  submittedCount: number;
  gradedCount: number;
  pendingCount: number;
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

type ServerQna = {
  id: number;
  classroomId: number;
  assessmentId: number | null;
  assessmentTitle: string | null;
  writerId: number;
  writerName: string;
  writerRole: string; // "STUDENT" | "TEACHER"
  mine: boolean;
  content: string;
  anonymous: boolean;
  secret: boolean;
  parentId: number | null;
  replies: ServerQna[] | null;
  createdAt: string;
};

/* =========================
   변환 도우미
========================= */

// data만 바꿔서 다시 감쌈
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

const toTeacherRoom = (c: ServerClassroom): TeacherRoom => ({
  roomId: c.id,
  title: c.name,
  ...splitClassroomName(c.name),
  studentCount: c.studentCount ?? null,
  openCount: c.ongoingAssessmentCount ?? null,
  inviteCode: c.inviteCode,
});

type Counts = Pick<TeacherAssessment, "totalCount" | "submittedCount" | "gradedCount">;
const NO_COUNTS: Counts = { totalCount: 0, submittedCount: 0, gradedCount: 0 };

const toCounts = (g: ServerGradingSummary | undefined): Counts =>
  g ? { totalCount: g.totalStudents, submittedCount: g.submittedCount, gradedCount: g.gradedCount } : NO_COUNTS;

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

const gradingToAssessment = (g: ServerGradingSummary): TeacherAssessment => ({
  assessmentId: g.assessmentId,
  roomId: g.classroomId,
  className: splitClassroomName(g.classroomName ?? "").className,
  subject: g.subject,
  title: g.title,
  description: "", // 채점 현황 응답에는 내용이 없음 (메인 화면에서는 안 씀)
  dueAt: toIso(g.dueDate),
  ...toCounts(g),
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

// Q&A 작성자 표시: 선생님은 "OOO 선생님", 익명 학생은 "익명"
const qnaAuthor = (q: ServerQna) =>
  q.writerRole?.toUpperCase().includes("TEACHER")
    ? `${q.writerName} 선생님`
    : q.anonymous
      ? "익명"
      : q.writerName;

const byCreatedAt = (a: ServerQna, b: ServerQna) => a.createdAt.localeCompare(b.createdAt);

const toAnswer = (q: ServerQna): Answer => ({
  answerId: q.id,
  content: q.content,
  authorName: qnaAuthor(q),
  createdAt: toIso(q.createdAt),
});

const toQuestion = (q: ServerQna): Question => ({
  questionId: q.id,
  content: q.content,
  authorName: qnaAuthor(q),
  createdAt: toIso(q.createdAt),
  answers: [...(q.replies ?? [])].sort(byCreatedAt).map(toAnswer),
});

/* =========================
   채점 현황 (제출 수 / 채점 완료 수)
   GET /api/assessments/grading 한 번으로 내 모든 수행평가의 현황을 받음
========================= */

const fetchGrading = () => request<ApiResponse<ServerGradingSummary[]>>("GET", "/api/assessments/grading");

const gradingById = async () => {
  const res = await fetchGrading();
  return new Map(res.data.map((g) => [g.assessmentId, g]));
};

/* =========================
   내 클래스 / 방
========================= */

export const getTeacherRooms = async (): Promise<ApiResponse<TeacherRoom[]>> => {
  const res = await request<ApiResponse<ServerClassroom[]>>("GET", "/api/classrooms/my");
  return mapData(res, (list) => list.map(toTeacherRoom));
};

export const getTeacherRoom = async (roomId: number): Promise<ApiResponse<TeacherRoom>> => {
  const res = await request<ApiResponse<ServerClassroomOverview>>("GET", `/api/classrooms/${roomId}/overview`);
  return mapData(res, (o) => toTeacherRoom(o.classroom));
};

// 서버는 방 이름 하나만 받음 → "2학년 1반 수학"으로 합쳐서 보냄
export const createRoom = async (body: CreateRoomBody): Promise<ApiResponse<TeacherRoom>> => {
  const name = `${body.grade}학년 ${body.classNum}반 ${body.subject}`;
  const res = await request<ApiResponse<ServerClassroom>>("POST", "/api/classrooms", { name });
  // 막 만든 방이라 서버가 수를 안 주면 0
  return mapData(res, (c) => ({
    ...toTeacherRoom(c),
    studentCount: c.studentCount ?? 0,
    openCount: c.ongoingAssessmentCount ?? 0,
  }));
};

export const deleteRoom = (roomId: number) =>
  request<ApiResponse<null>>("DELETE", `/api/classrooms/${roomId}`);

export const findTeacherClassByCode = async (code: string): Promise<ApiResponse<ClassInfo>> => {
  const res = await request<ApiResponse<ServerClassroomPreview>>(
    "GET",
    `/api/classrooms/preview?inviteCode=${encodeURIComponent(code)}`
  );
  return mapData(res, (p) => ({ roomId: p.id, name: p.name, subject: splitClassroomName(p.name).subject }));
};

// 선생님은 공동 담당 교사로 참여 (본인이 만든 방은 서버가 거절)
export const joinRoomAsTeacher = async (inviteCode: string): Promise<ApiResponse<TeacherRoom>> => {
  const res = await request<ApiResponse<ServerClassroom>>("POST", "/api/classrooms/join", { inviteCode });
  return mapData(res, toTeacherRoom);
};

/* =========================
   수행평가
========================= */

// 메인 달력 / 채점 대기: 채점 현황 API가 내 모든 수행평가를 현황과 함께 줌
export const getTeacherAssessments = async (): Promise<ApiResponse<TeacherAssessment[]>> => {
  const res = await fetchGrading();
  return mapData(res, (list) => list.map(gradingToAssessment));
};

// 방 하나: 전체(진행중 + 종료) 목록 + 채점 현황
export const getRoomAssessments = async (roomId: number): Promise<ApiResponse<TeacherAssessment[]>> => {
  const [res, grading] = await Promise.all([
    request<ApiResponse<ServerAssessment[]>>("GET", `/api/assessments/classroom/${roomId}?status=all`),
    gradingById(),
  ]);
  return mapData(res, (list) => list.map((a) => toTeacherAssessment(a, toCounts(grading.get(a.id)))));
};

export const getAssessment = async (assessmentId: number): Promise<ApiResponse<TeacherAssessment>> => {
  const [res, grading] = await Promise.all([
    request<ApiResponse<ServerAssessment>>("GET", `/api/assessments/${assessmentId}`),
    gradingById(),
  ]);
  return mapData(res, (a) => toTeacherAssessment(a, toCounts(grading.get(a.id))));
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

// 수행평가 삭제 (서버가 제출물 / 점수도 함께 삭제)
export const deleteAssessment = (assessmentId: number) =>
  request<ApiResponse<null>>("DELETE", `/api/assessments/${assessmentId}`);

/* =========================
   채점
========================= */

// 최종 제출(SUBMITTED)만, 제출한 순
export const getSubmissions = async (assessmentId: number): Promise<ApiResponse<Submission[]>> => {
  const res = await request<ApiResponse<ServerSubmission[]>>("GET", `/api/submissions/assessment/${assessmentId}`);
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

/* =========================
   방 Q&A (선생님 방)
   서버는 최신순으로 주지만 화면은 오래된 순(새 글이 아래)이라 다시 정렬
========================= */

export const getRoomQuestions = async (roomId: number): Promise<ApiResponse<Question[]>> => {
  const res = await request<ApiResponse<ServerQna[]>>("GET", `/api/classrooms/${roomId}/qna`);
  return mapData(res, (list) => [...list].sort(byCreatedAt).map(toQuestion));
};

// 선생님 답변 = 질문(parentId)에 다는 글
export const answerRoomQuestion = async (
  roomId: number,
  questionId: number,
  content: string
): Promise<ApiResponse<Answer>> => {
  const res = await request<ApiResponse<ServerQna>>("POST", `/api/classrooms/${roomId}/qna`, {
    content,
    parentId: questionId,
  });
  return mapData(res, toAnswer);
};
