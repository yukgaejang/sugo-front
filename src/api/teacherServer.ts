import { request, type ApiResponse } from "./client";
import { classLabel } from "../utils/roomName";
import { DEFAULT_SUBMISSION_TYPES, type SubmissionMethod } from "./room";
import type {
  AssessmentBody,
  CreateRoomBody,
  RoomStudent,
  SubmitStatus,
  Submission,
  TeacherAssessment,
  TeacherRoom,
} from "./teacher";
import {
  findClassByCode,
  isSubmitted,
  mapData,
  splitClassroomName,
  toIso,
  toServerDate,
  toSubmissionTypes,
  type ServerAssessment,
  type ServerClassroom,
  type ServerClassroomOverview,
  type ServerSubmission,
} from "./serverCommon";

/* =========================================================
   선생님 화면 API - 실제 서버 버전 (teacher.ts에서 TEACHER_USE_MOCK이 false일 때 사용)

   백엔드 명세: {VITE_API_BASE_URL}/swagger-ui/index.html  (Sugo API v0.1.0)
   - 서버 응답(Server* 타입)을 화면이 쓰는 모양(TeacherRoom 등)으로 바꿔서 돌려줌
     → 화면 코드는 목업일 때와 똑같이 res.data를 씀
   - 학생 화면과 같이 쓰는 서버 응답 모양 / 변환 도우미는 serverCommon.ts
========================================================= */

/* =========================
   서버 응답 모양 (선생님 화면에서만 쓰는 것)
========================= */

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

// GET /api/classrooms/{classroomId}/students - 방 학생 목록 (이름순)
type ServerClassroomStudent = {
  studentId: number;
  name: string;
  email: string;
  joinedAt: string;
  submissions: { assessmentId: number; status: SubmitStatus }[] | null;
};

const toTeacherRoom = (c: ServerClassroom): TeacherRoom => ({
  roomId: c.id,
  title: c.name,
  ...splitClassroomName(c.name),
  studentCount: c.studentCount ?? null,
  openCount: c.ongoingAssessmentCount ?? null,
  inviteCode: c.inviteCode,
  color: c.color ?? null,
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
  submissionTypes: toSubmissionTypes(a),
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
  submissionTypes: DEFAULT_SUBMISSION_TYPES, // 채점 현황 응답에는 없음 (메인 화면에서는 안 씀)
  ...toCounts(g),
});

const toSubmission = (s: ServerSubmission): Submission => ({
  submissionId: s.id,
  studentName: s.studentName,
  link: s.linkUrl,
  files: (s.files ?? []).map((f) => ({ name: f.fileName, url: null, fileId: f.id })),
  submittedAt: toIso(s.submittedAt ?? s.updatedAt),
  score: s.score,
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
  const name = `${classLabel(body.grade, body.classNums)} ${body.subject}`;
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

// 학생 화면과 같은 API (GET /api/classrooms/preview?inviteCode=)
export const findTeacherClassByCode = findClassByCode;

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
  submissionTypes: body.submissionTypes,
  // 예전 서버(#94, 한 개만 받음)용: 순서가 어긋나 프론트가 먼저 배포돼도 고른 값이 "둘 다"로 덮이지 않게 같이 보냄
  // (새 서버는 이 값을 무시함, 백엔드 #96 배포가 끝나면 지워도 됨)
  submissionType: toLegacySubmissionType(body.submissionTypes),
});

// 링크·파일 중 하나만 골랐으면 그 값, 아니면 둘 다 (수기는 예전 서버에 없음)
const toLegacySubmissionType = (types: SubmissionMethod[]) => {
  const linkOrFile = types.filter((t) => t !== "PAPER");
  return linkOrFile.length === 1 ? linkOrFile[0] : "BOTH";
};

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

export const rejectSubmission = async (submissionId: number, reason: string): Promise<ApiResponse<null>> => {
  const res = await request<ApiResponse<ServerSubmission>>("POST", `/api/submissions/${submissionId}/reject`, { reason });
  return { ...res, data: null };
};

/* =========================
   방 학생 목록
========================= */

export const getRoomStudents = async (roomId: number): Promise<ApiResponse<RoomStudent[]>> => {
  const res = await request<ApiResponse<ServerClassroomStudent[]>>("GET", `/api/classrooms/${roomId}/students`);
  return mapData(res, (list) =>
    (list ?? []).map((s) => ({
      studentId: s.studentId,
      name: s.name,
      email: s.email ?? "",
      submissions: (s.submissions ?? []).map((x) => ({ assessmentId: x.assessmentId, status: x.status ?? null })),
    }))
  );
};
