import { MOCK_INVITE_CODE_LENGTH, SERVER_INVITE_CODE_LENGTH, TEACHER_USE_MOCK } from "./client";
import * as mock from "./mock/teacherMock";
import * as server from "./teacherServer";
import * as roomMock from "./mock/roomMock";
import { deleteRoomQna, fetchRoomQna, postRoomReply, putClassroomColor, putRoomQna } from "./serverCommon";
import { saveRoomColor } from "../utils/roomColor";
import type { SubmissionMethod } from "./room";

// 선생님 화면용 API (내 클래스 / 방 만들기·참여 / 수행평가 관리 / 채점)
// Q&A는 학생 화면과 같은 API (실제 서버는 serverCommon.ts, 더미는 mock/roomMock.ts)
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
  color: string | null; // 내가 고른 방 색 (#RRGGBB, null이면 기본 노랑)
};

// 방 만들기 요청
export type CreateRoomBody = {
  grade: number;
  classNums: number[]; // 반 (두 반 이상이면 같이 듣는 과목 → 방 하나 "2학년 1·2반 역사")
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
  submissionTypes: SubmissionMethod[];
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
  submissionTypes: SubmissionMethod[]; // 1개 이상
};

// 학생 제출물 (채점 화면)
export type Submission = {
  submissionId: number;
  studentName: string;
  link: string | null;
  // 제출한 파일들 (url: 더미 데이터의 주소, fileId: 실제 서버 파일 번호 → 누를 때 주소를 받아 엶)
  files: { name: string; url: string | null; fileId?: number }[];
  submittedAt: string; // ISO
  score: number | null; // 채점 전이면 null
};

// 방에 들어온 학생 (선생님 방의 학생 목록)
// submissions: 진행 중인 수행평가마다 제출 상태 (마감 빠른 순)
//   SUBMITTED 제출 / DRAFT 임시 저장(제출 취소 포함) / null 아직 아무것도 안 함
export type SubmitStatus = "SUBMITTED" | "DRAFT" | null;
export type RoomStudent = {
  studentId: number;
  name: string;
  email: string;
  submissions: { assessmentId: number; status: SubmitStatus }[];
};

/* =========================
   내 클래스 / 방 만들기 / 방 참여
========================= */

// 초대 코드 자리 수 - 선생님 API가 더미인지 실제 서버인지에 따라 (학생 쪽은 student.ts, USE_MOCK 기준)
export const INVITE_CODE_LENGTH = TEACHER_USE_MOCK ? MOCK_INVITE_CODE_LENGTH : SERVER_INVITE_CODE_LENGTH;

/**
 * 내가 담당하는 방 목록
 * 서버: GET /api/classrooms/my (학생 수 studentCount, 진행중 수 ongoingAssessmentCount 포함)
 * Response: ApiResponse<TeacherRoom[]>
 */
export const getTeacherRooms = () =>
  TEACHER_USE_MOCK ? mock.getTeacherRooms() : server.getTeacherRooms();

/**
 * 내 방 색 바꾸기 (나한테만 보임, 반 목록 색 동그라미 + 달력 막대, 학생과 같은 API)
 * 서버: PUT /api/classrooms/{classroomId}/color  { color: "#RRGGBB" | null }  null이면 기본 노랑으로
 */
export const updateTeacherRoomColor = (roomId: number, color: string | null): Promise<unknown> =>
  TEACHER_USE_MOCK ? saveRoomColor(roomId, color) : putClassroomColor(roomId, color);

/**
 * 방 정보 (선생님 토큰이면 초대 코드 / 학생 수 포함 — room.ts의 getRoom과 같은 주소)
 * 서버: GET /api/classrooms/{classroomId}/overview (classroom 부분)
 * Response: ApiResponse<TeacherRoom>
 */
export const getTeacherRoom = (roomId: number) =>
  TEACHER_USE_MOCK ? mock.getTeacherRoom(roomId) : server.getTeacherRoom(roomId);

/**
 * 방 만들기 (만든 선생님이 담당, 초대 코드는 서버가 생성)
 * 서버: POST /api/classrooms  { name: "2학년 1반 수학" } (학년·반·과목을 이름 하나로 합쳐서 보냄)
 * Response: ApiResponse<TeacherRoom>  (초대 코드는 서버가 만든 영문 대문자 + 숫자 6자리)
 */
export const createRoom = (body: CreateRoomBody) =>
  TEACHER_USE_MOCK ? mock.createRoom(body) : server.createRoom(body);

/**
 * 방 삭제 (방의 수행평가 / 제출물 / 점수 / Q&A도 함께 삭제, 참여 학생 화면에서도 사라짐)
 * 서버: DELETE /api/classrooms/{classroomId} (수행평가 / 제출 / Q&A 등도 함께 삭제)
 * Response: ApiResponse<null>
 */
export const deleteRoom = (roomId: number) =>
  TEACHER_USE_MOCK ? mock.deleteRoom(roomId) : server.deleteRoom(roomId);

/**
 * 초대 코드로 클래스 확인 (student.ts의 findClassByCode와 같은 API)
 * 서버: GET /api/classrooms/preview?inviteCode=
 * Response: ApiResponse<ClassInfo>
 */
export const findTeacherClassByCode = (code: string) =>
  TEACHER_USE_MOCK ? mock.findTeacherClassByCode(code) : server.findTeacherClassByCode(code);

/**
 * 공동 담당 교사로 참여 (선생님 토큰이면 담당 교사로 추가 — student.ts의 joinRoom과 같은 주소)
 * 서버: POST /api/classrooms/join  { inviteCode }  (선생님은 공동 담당 교사로 참여, 본인이 만든 방은 불가)
 * Response: ApiResponse<TeacherRoom>
 */
export const joinRoomAsTeacher = (inviteCode: string) =>
  TEACHER_USE_MOCK ? mock.joinRoomAsTeacher(inviteCode) : server.joinRoomAsTeacher(inviteCode);

/* =========================
   수행평가
========================= */

/**
 * 담당하는 모든 방의 수행평가 (메인 달력 / 채점 대기)
 * 서버: GET /api/assessments/grading (내 모든 학급 수행평가 + 반 학생 수 / 제출 수 / 채점 완료 수)
 * Response: ApiResponse<TeacherAssessment[]>
 */
export const getTeacherAssessments = () =>
  TEACHER_USE_MOCK ? mock.getTeacherAssessments() : server.getTeacherAssessments();

/**
 * 방 하나의 수행평가 (선생님 토큰이면 제출 / 채점 현황 포함 — room.ts의 getAssessments와 같은 주소)
 * 서버: GET /api/assessments/classroom/{id}?status=all + 채점 현황(/api/assessments/grading)으로 제출 수
 * Response: ApiResponse<TeacherAssessment[]>
 */
export const getRoomAssessments = (roomId: number) =>
  TEACHER_USE_MOCK ? mock.getRoomAssessments(roomId) : server.getRoomAssessments(roomId);

/**
 * 수행평가 하나 (수정 / 채점 화면)
 * 서버: GET /api/assessments/{assessmentId} + 채점 현황(/api/assessments/grading)으로 제출 수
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

/**
 * 수행평가 삭제 (제출물 / 점수도 함께 삭제, 학생 화면에서도 사라짐)
 * 서버: DELETE /api/assessments/{assessmentId}
 * Response: ApiResponse<null>
 */
export const deleteAssessment = (assessmentId: number) =>
  TEACHER_USE_MOCK ? mock.deleteAssessment(assessmentId) : server.deleteAssessment(assessmentId);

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

/**
 * 과제 기각 (제출했고 채점 전인 과제만, 사유 1~500자)
 * 서버: POST /api/submissions/{submissionId}/reject  { reason }
 * - 학생 과제는 임시 저장으로 돌아가고 학생에게 사유가 알림(디스코드 포함)으로 감
 * - 마감이 지났어도 기각 후 24시간 안에는 다시 낼 수 있음
 * Response: ApiResponse<null> (기각된 과제는 제출 목록에서 빠짐)
 */
export const rejectSubmission = (submissionId: number, reason: string) =>
  TEACHER_USE_MOCK ? mock.rejectSubmission(submissionId, reason) : server.rejectSubmission(submissionId, reason);

/**
 * 방에 들어온 학생 목록 (이름순) + 진행 중인 수행평가별 제출 상태
 * 서버: GET /api/classrooms/{classroomId}/students (그 방 담당 선생님만)
 * Response: ApiResponse<RoomStudent[]>
 */
export const getRoomStudents = (roomId: number) =>
  TEACHER_USE_MOCK ? mock.getRoomStudents(roomId) : server.getRoomStudents(roomId);

/* =========================
   방 Q&A (선생님 방)
   학생 방과 같은 API / 같은 더미 데이터 (실제 서버 요청은 serverCommon.ts)
========================= */

/**
 * 방 Q&A 목록 (질문 + 답변, 오래된 순)
 * 서버: GET /api/classrooms/{classroomId}/qna (서버는 최신순 → 오래된 순으로 다시 정렬)
 * Response: ApiResponse<Question[]>
 */
export const getRoomQuestions = (roomId: number) =>
  TEACHER_USE_MOCK ? roomMock.getQuestions(roomId) : fetchRoomQna(roomId);

/**
 * 질문에 답변 등록
 * 서버: POST /api/classrooms/{classroomId}/qna  { content, parentId: questionId }
 * Response: ApiResponse<Answer>
 */
export const answerRoomQuestion = (roomId: number, questionId: number, content: string) =>
  TEACHER_USE_MOCK
    ? roomMock.createAnswer(questionId, content)
    : postRoomReply(roomId, questionId, content);

/**
 * 내 답변 수정 (서버가 쓴 사람만 허용)
 * 서버: PUT /api/classrooms/{classroomId}/qna/{answerId}  { content }
 */
export const updateRoomAnswer = (roomId: number, answerId: number, content: string): Promise<{ data: { content: string } | null }> =>
  TEACHER_USE_MOCK ? roomMock.updateAnswer(roomId, answerId, content) : putRoomQna(roomId, answerId, content);

/**
 * 질문 / 답변 삭제 (그 방 선생님은 학생 글도 가능, 질문을 지우면 답변도 같이 지워짐)
 * 서버: DELETE /api/classrooms/{classroomId}/qna/{id}
 */
export const deleteRoomQuestion = (roomId: number, questionId: number) =>
  TEACHER_USE_MOCK ? roomMock.deleteQuestion(roomId, questionId) : deleteRoomQna(roomId, questionId);

export const deleteRoomAnswer = (roomId: number, answerId: number) =>
  TEACHER_USE_MOCK ? roomMock.deleteAnswer(roomId, answerId) : deleteRoomQna(roomId, answerId);
