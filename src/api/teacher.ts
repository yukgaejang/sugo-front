import { request, USE_MOCK, type ApiResponse } from "./client";
import type { ClassInfo } from "./student";
import * as mock from "./mock/teacherMock";

// 선생님 화면용 API (내 클래스 / 방 만들기·참여 / 수행평가 관리 / 채점)
// Q&A는 room.ts의 getQuestions / createAnswer를 같이 사용
// USE_MOCK이면 mock/teacherMock.ts의 더미 응답, 아니면 실제 서버 요청

/* =========================
   타입 (서버 응답의 data 모양)
   ※ 백엔드 명세가 확정되면 필드 이름을 여기서 맞춰주면 됨
========================= */

// 선생님이 담당하는 방(클래스)
export type TeacherRoom = {
  roomId: number;
  title: string; // "2학년 1반 역사"
  className: string; // "2학년 1반"
  subject: string; // "역사"
  studentCount: number;
  openCount: number; // 진행중 수행평가 수
  inviteCode: string; // 학생 / 공동 담당 교사 초대 코드
};

// 방 만들기 요청
export type CreateRoomBody = {
  grade: number;
  classNum: number;
  subject: string;
};

// 선생님 화면에서 보는 수행평가 (제출/채점 현황 포함)
export type TeacherAssessment = {
  assessmentId: number;
  roomId: number;
  className: string;
  subject: string;
  title: string;
  description: string;
  dueAt: string; // ISO
  totalCount: number; // 반 학생 수
  submittedCount: number;
  gradedCount: number;
};

// 수행평가 등록 / 수정 요청
export type AssessmentBody = {
  subject: string;
  title: string;
  description: string;
  dueAt: string; // ISO
};

// 학생 제출물 (채점 화면)
export type Submission = {
  submissionId: number;
  studentName: string;
  link: string | null;
  fileName: string | null;
  fileUrl: string | null; // 파일 다운로드 주소
  submittedAt: string; // ISO
  score: number | null; // 채점 전이면 null
};

/* =========================
   내 클래스 / 방 만들기 / 방 참여
========================= */

/**
 * 내가 담당하는 방 목록
 * GET /api/teachers/me/rooms
 * Request : 없음
 * Response: ApiResponse<TeacherRoom[]>
 */
export const getTeacherRooms = () =>
  USE_MOCK
    ? mock.getTeacherRooms()
    : request<ApiResponse<TeacherRoom[]>>("GET", "/api/teachers/me/rooms");

/**
 * 방 정보 (선생님 토큰이면 초대 코드 / 학생 수 포함 — room.ts의 getRoom과 같은 주소)
 * GET /api/rooms/{roomId}
 * Request : 없음
 * Response: ApiResponse<TeacherRoom>  /  담당하지 않는 방이면 실패 응답
 */
export const getTeacherRoom = (roomId: number) =>
  USE_MOCK
    ? mock.getTeacherRoom(roomId)
    : request<ApiResponse<TeacherRoom>>("GET", `/api/rooms/${roomId}`);

/**
 * 방 만들기 (만든 선생님이 담당, 초대 코드는 서버가 생성)
 * POST /api/rooms
 * Request : CreateRoomBody { grade, classNum, subject }
 * Response: ApiResponse<TeacherRoom>  /  같은 반·과목이 있으면 실패 응답
 */
export const createRoom = (body: CreateRoomBody) =>
  USE_MOCK
    ? mock.createRoom(body)
    : request<ApiResponse<TeacherRoom>>("POST", "/api/rooms", body);

/**
 * 방 삭제 (방의 수행평가 / 제출물 / 점수 / Q&A도 함께 삭제, 참여 학생 화면에서도 사라짐)
 * DELETE /api/rooms/{roomId}
 * Request : 없음
 * Response: ApiResponse<null> (204 No Content여도 됨)  /  담당하지 않는 방이면 실패 응답
 */
export const deleteRoom = (roomId: number) =>
  USE_MOCK
    ? mock.deleteRoom(roomId)
    : request<ApiResponse<null>>("DELETE", `/api/rooms/${roomId}`);

/**
 * 초대 코드로 클래스 확인 (student.ts의 findClassByCode와 같은 API)
 * GET /api/rooms/invite/{code}
 * Request : 없음
 * Response: ApiResponse<ClassInfo>
 */
export const findTeacherClassByCode = (code: string) =>
  USE_MOCK
    ? mock.findTeacherClassByCode(code)
    : request<ApiResponse<ClassInfo>>("GET", `/api/rooms/invite/${code}`);

/**
 * 공동 담당 교사로 참여 (선생님 토큰이면 담당 교사로 추가 — student.ts의 joinRoom과 같은 주소)
 * POST /api/rooms/join
 * Request : { inviteCode: string }
 * Response: ApiResponse<TeacherRoom>
 */
export const joinRoomAsTeacher = (inviteCode: string) =>
  USE_MOCK
    ? mock.joinRoomAsTeacher(inviteCode)
    : request<ApiResponse<TeacherRoom>>("POST", "/api/rooms/join", { inviteCode });

/* =========================
   수행평가
========================= */

/**
 * 담당하는 모든 방의 수행평가 (메인 달력 / 채점 대기)
 * GET /api/teachers/me/assessments
 * Request : 없음
 * Response: ApiResponse<TeacherAssessment[]>
 */
export const getTeacherAssessments = () =>
  USE_MOCK
    ? mock.getTeacherAssessments()
    : request<ApiResponse<TeacherAssessment[]>>("GET", "/api/teachers/me/assessments");

/**
 * 방 하나의 수행평가 (선생님 토큰이면 제출 / 채점 현황 포함 — room.ts의 getAssessments와 같은 주소)
 * GET /api/rooms/{roomId}/assessments
 * Request : 없음
 * Response: ApiResponse<TeacherAssessment[]>
 */
export const getRoomAssessments = (roomId: number) =>
  USE_MOCK
    ? mock.getRoomAssessments(roomId)
    : request<ApiResponse<TeacherAssessment[]>>("GET", `/api/rooms/${roomId}/assessments`);

/**
 * 수행평가 하나 (수정 / 채점 화면)
 * GET /api/assessments/{assessmentId}
 * Request : 없음
 * Response: ApiResponse<TeacherAssessment>
 */
export const getAssessment = (assessmentId: number) =>
  USE_MOCK
    ? mock.getAssessment(assessmentId)
    : request<ApiResponse<TeacherAssessment>>("GET", `/api/assessments/${assessmentId}`);

/**
 * 수행평가 등록 (선택한 반마다 하나씩 생성)
 * POST /api/assessments
 * Request : { roomIds: number[], subject, title, description, dueAt }
 * Response: ApiResponse<TeacherAssessment[]>
 */
export const createAssessment = (roomIds: number[], body: AssessmentBody) =>
  USE_MOCK
    ? mock.createAssessment(roomIds, body)
    : request<ApiResponse<TeacherAssessment[]>>("POST", "/api/assessments", { roomIds, ...body });

/**
 * 수행평가 수정
 * PUT /api/assessments/{assessmentId}
 * Request : AssessmentBody { subject, title, description, dueAt }
 * Response: ApiResponse<TeacherAssessment>
 */
export const updateAssessment = (assessmentId: number, body: AssessmentBody) =>
  USE_MOCK
    ? mock.updateAssessment(assessmentId, body)
    : request<ApiResponse<TeacherAssessment>>("PUT", `/api/assessments/${assessmentId}`, body);

/* =========================
   채점
========================= */

/**
 * 수행평가 제출물 목록 (제출한 순)
 * GET /api/assessments/{assessmentId}/submissions
 * Request : 없음
 * Response: ApiResponse<Submission[]>
 */
export const getSubmissions = (assessmentId: number) =>
  USE_MOCK
    ? mock.getSubmissions(assessmentId)
    : request<ApiResponse<Submission[]>>("GET", `/api/assessments/${assessmentId}/submissions`);

/**
 * 점수 입력 / 수정 (0~100 정수)
 * PATCH /api/submissions/{submissionId}/score
 * Request : { score: number }
 * Response: ApiResponse<Submission>
 */
export const gradeSubmission = (submissionId: number, score: number) =>
  USE_MOCK
    ? mock.gradeSubmission(submissionId, score)
    : request<ApiResponse<Submission>>("PATCH", `/api/submissions/${submissionId}/score`, { score });
