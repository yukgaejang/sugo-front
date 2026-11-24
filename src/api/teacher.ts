import { TEACHER_USE_MOCK } from "./client";
import * as mock from "./mock/teacherMock";
import * as server from "./teacherServer";

// 선생님 화면용 API (내 클래스 / 방 만들기·참여 / 수행평가 관리 / 채점)
// Q&A는 room.ts의 getQuestions / createAnswer를 같이 사용
// TEACHER_USE_MOCK이면 mock/teacherMock.ts의 더미 응답,
// 아니면 teacherServer.ts가 실제 서버에 요청하고 응답을 아래 타입 모양으로 바꿔서 돌려줌
// (실제 서버 주소 / 응답 모양 / 아직 없는 API 목록은 teacherServer.ts 참고)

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
  studentCount: number | null; // 서버가 아직 안 줌 → null이면 화면에 "-"
  openCount: number | null; // 진행중 수행평가 수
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
 * 서버: GET /api/classrooms/my (+ 방마다 GET /api/assessments/classroom/{id}/ongoing 으로 진행중 수)
 * Response: ApiResponse<TeacherRoom[]>  ※ 학생 수는 서버에 없어서 null
 */
export const getTeacherRooms = () =>
  TEACHER_USE_MOCK ? mock.getTeacherRooms() : server.getTeacherRooms();

/**
 * 방 정보 (선생님 토큰이면 초대 코드 / 학생 수 포함 — room.ts의 getRoom과 같은 주소)
 * 서버: GET /api/classrooms/{classroomId}/overview
 * Response: ApiResponse<TeacherRoom>  ※ 학생 수는 서버에 없어서 null
 */
export const getTeacherRoom = (roomId: number) =>
  TEACHER_USE_MOCK ? mock.getTeacherRoom(roomId) : server.getTeacherRoom(roomId);

/**
 * 방 만들기 (만든 선생님이 담당, 초대 코드는 서버가 생성)
 * 서버: POST /api/classrooms  { name: "2학년 1반 수학" } (학년·반·과목을 이름 하나로 합쳐서 보냄)
 * Response: ApiResponse<TeacherRoom>  (초대 코드는 서버가 만든 4자리)
 */
export const createRoom = (body: CreateRoomBody) =>
  TEACHER_USE_MOCK ? mock.createRoom(body) : server.createRoom(body);

/**
 * 방 삭제 (방의 수행평가 / 제출물 / 점수 / Q&A도 함께 삭제, 참여 학생 화면에서도 사라짐)
 * 서버: ⚠️ API 없음 → 실제 서버 모드에서는 "준비되지 않았어요" 오류
 */
export const deleteRoom = (roomId: number) =>
  TEACHER_USE_MOCK ? mock.deleteRoom(roomId) : server.deleteRoom(roomId);

/**
 * 초대 코드로 클래스 확인 (student.ts의 findClassByCode와 같은 API)
 * 서버: ⚠️ API 없음 → 실제 서버 모드에서는 "준비되지 않았어요" 오류
 */
export const findTeacherClassByCode = (code: string) =>
  TEACHER_USE_MOCK ? mock.findTeacherClassByCode(code) : server.findTeacherClassByCode(code);

/**
 * 공동 담당 교사로 참여 (선생님 토큰이면 담당 교사로 추가 — student.ts의 joinRoom과 같은 주소)
 * 서버: POST /api/classrooms/join  { inviteCode }  (명세에는 "학생 참여"로만 적혀 있어 선생님도 되는지 확인 필요)
 * Response: ApiResponse<TeacherRoom>
 */
export const joinRoomAsTeacher = (inviteCode: string) =>
  TEACHER_USE_MOCK ? mock.joinRoomAsTeacher(inviteCode) : server.joinRoomAsTeacher(inviteCode);

/* =========================
   수행평가
========================= */

/**
 * 담당하는 모든 방의 수행평가 (메인 달력 / 채점 대기)
 * 서버: 방마다 GET /api/assessments/classroom/{id}/ongoing + GET /api/assessments/calendar (지난달~다음달)
 *       + 수행평가마다 제출 통계 / 제출 목록 (제출 수, 채점 완료 수)
 * Response: ApiResponse<TeacherAssessment[]>
 */
export const getTeacherAssessments = () =>
  TEACHER_USE_MOCK ? mock.getTeacherAssessments() : server.getTeacherAssessments();

/**
 * 방 하나의 수행평가 (선생님 토큰이면 제출 / 채점 현황 포함 — room.ts의 getAssessments와 같은 주소)
 * 서버: GET /api/assessments/classroom/{id}/ongoing + 달력(지난달~다음달) 중 이 방 것
 *       ⚠️ 방별 전체 목록 API가 없어서 오래전에 끝난 수행평가는 안 보임
 * Response: ApiResponse<TeacherAssessment[]>
 */
export const getRoomAssessments = (roomId: number) =>
  TEACHER_USE_MOCK ? mock.getRoomAssessments(roomId) : server.getRoomAssessments(roomId);

/**
 * 수행평가 하나 (수정 / 채점 화면)
 * 서버: GET /api/assessments/{assessmentId} + 제출 통계 / 제출 목록
 * Response: ApiResponse<TeacherAssessment>
 */
export const getAssessment = (assessmentId: number) =>
  TEACHER_USE_MOCK ? mock.getAssessment(assessmentId) : server.getAssessment(assessmentId);

/**
 * 수행평가 등록 (선택한 반마다 하나씩 생성)
 * 서버: POST /api/assessments  { classroomIds, subject, title, content, dueDate }
 * Response: ApiResponse<TeacherAssessment[]>
 */
export const createAssessment = (roomIds: number[], body: AssessmentBody) =>
  TEACHER_USE_MOCK ? mock.createAssessment(roomIds, body) : server.createAssessment(roomIds, body);

/**
 * 수행평가 수정
 * 서버: PUT /api/assessments/{assessmentId}  { subject, title, content, dueDate }
 * Response: ApiResponse<TeacherAssessment>
 */
export const updateAssessment = (assessmentId: number, body: AssessmentBody) =>
  TEACHER_USE_MOCK ? mock.updateAssessment(assessmentId, body) : server.updateAssessment(assessmentId, body);

/* =========================
   채점
========================= */

/**
 * 수행평가 제출물 목록 (제출한 순)
 * 서버: GET /api/submissions/assessment/{assessmentId} (임시 저장 DRAFT는 빼고 최종 제출만)
 * Response: ApiResponse<Submission[]>  ※ 서버는 파일 없이 링크만 받음
 */
export const getSubmissions = (assessmentId: number) =>
  TEACHER_USE_MOCK ? mock.getSubmissions(assessmentId) : server.getSubmissions(assessmentId);

/**
 * 점수 입력 / 수정 (0~100 정수)
 * 서버: PUT /api/submissions/{submissionId}/score  { score }
 * Response: ApiResponse<Submission>
 */
export const gradeSubmission = (submissionId: number, score: number) =>
  TEACHER_USE_MOCK ? mock.gradeSubmission(submissionId, score) : server.gradeSubmission(submissionId, score);
