import { request, USE_MOCK, type ApiResponse } from "./client";
import * as mock from "./mock/roomMock";
import * as server from "./studentServer";

// 방 상세 화면용 API (방 정보 / 수행평가 / 제출 / Q&A / 점수)
// 방 정보와 Q&A는 학생 / 선생님 화면이 같이 사용 — 서버가 토큰의 역할로 권한을 확인
// USE_MOCK이면 mock/roomMock.ts의 더미 응답,
// 아니면 studentServer.ts가 실제 서버에 요청하고 응답을 아래 타입 모양으로 바꿔서 돌려줌
// ※ Q&A는 백엔드 수정 중이라 아직 실제 서버와 연동 전 (예전 주소 그대로)

/* =========================
   타입 (서버 응답의 data 모양)
   ※ 백엔드 명세가 확정되면 필드 이름을 여기서 맞춰주면 됨
========================= */

// 방 기본 정보
export type RoomDetail = {
  roomId: number;
  subject: string; // "수학"
  title: string; // "2학년 1반 수학"
  className: string; // "2학년 1반"
};

// 방 안의 수행평가 (학생 기준)
export type Assessment = {
  assessmentId: number;
  title: string;
  description: string;
  dueAt: string; // ISO "2026-07-15T14:59:00.000Z"
  submitted: boolean; // 내가 제출했는지
  graded: boolean; // 선생님이 채점했는지 (채점 후엔 다시 제출 불가)
};

// Q&A 답글
export type Answer = {
  answerId: number;
  content: string;
  authorName: string; // 학생은 "익명", 선생님은 "OOO 선생님"
  createdAt: string; // ISO
};

// Q&A 질문 (답글 포함)
export type Question = {
  questionId: number;
  content: string;
  authorName: string;
  createdAt: string; // ISO
  answers: Answer[];
};

// 점수 확인 (내가 제출했는지 + 내 점수, 채점 전이면 score가 null)
// ※ 반 전체 제출 수는 학생에게 보여주지 않음
export type ScoreItem = {
  assessmentId: number;
  title: string;
  submitted: boolean;
  score: number | null;
};

// 채점이 끝난 수행평가를 다시 제출하려 할 때 문구
export const GRADED_MESSAGE = "채점이 끝난 수행평가는 다시 제출할 수 없어요";

// 파일 제출 가능 여부 (실제 서버는 링크만 받음 → 더미 데이터일 때만 파일 선택 보임)
export const CAN_SUBMIT_FILE = USE_MOCK;

// 제출할 때 보내는 값 (링크 / 파일 중 하나 이상, 실제 서버는 링크 필수)
export type SubmitBody = {
  link?: string;
  file?: File;
};

export type SubmissionResult = {
  submissionId: number;
  submittedAt: string; // ISO
};

/* =========================
   방 정보 / 수행평가
========================= */

/**
 * 방 기본 정보 (참여한 학생 / 담당 선생님만)
 * 서버: GET /api/classrooms/{classroomId}/overview (classroom 부분)
 * Response: ApiResponse<RoomDetail>  /  참여하지 않은 방이면 실패 응답
 */
export const getRoom = (roomId: number) => (USE_MOCK ? mock.getRoom(roomId) : server.getRoom(roomId));

/**
 * 방의 수행평가 목록 (submitted = 내 제출 여부, graded = 채점 여부)
 * 서버: GET /api/assessments/classroom/{id}?status=all + GET /api/submissions/my
 * Response: ApiResponse<Assessment[]>
 */
export const getAssessments = (roomId: number) =>
  USE_MOCK ? mock.getAssessments(roomId) : server.getAssessments(roomId);

/* =========================
   제출 (학생)
========================= */

/**
 * 수행평가 제출 (채점 전에 다시 제출하면 이전 제출물을 바꿈)
 * 서버: POST /api/submissions  { assessmentId, linkUrl } (링크만, 파일 업로드 없음)
 * Response: ApiResponse<SubmissionResult>  /  마감 후, 채점 후면 실패 응답 (서버가 400으로 거절)
 */
export const submitAssessment = (assessmentId: number, body: SubmitBody) =>
  USE_MOCK ? mock.submitAssessment(assessmentId, body) : server.submitAssessment(assessmentId, body);

/* =========================
   Q&A (학생 / 선생님 공용)
========================= */

/**
 * 방의 Q&A 목록 (답글 포함, 오래된 순)
 * GET /api/rooms/{roomId}/questions
 * Request : 없음
 * Response: ApiResponse<Question[]>
 */
export const getQuestions = (roomId: number) =>
  USE_MOCK
    ? mock.getQuestions(roomId)
    : request<ApiResponse<Question[]>>("GET", `/api/rooms/${roomId}/questions`);

/**
 * 질문 등록 (학생)
 * POST /api/rooms/{roomId}/questions
 * Request : { content: string }
 * Response: ApiResponse<Question>
 */
export const createQuestion = (roomId: number, content: string) =>
  USE_MOCK
    ? mock.createQuestion(roomId, content)
    : request<ApiResponse<Question>>("POST", `/api/rooms/${roomId}/questions`, { content });

/**
 * 답글 / 답변 등록 (학생 답글, 선생님 답변 공용 — 작성자 표시는 서버가 역할로 결정)
 * POST /api/questions/{questionId}/answers
 * Request : { content: string }
 * Response: ApiResponse<Answer>
 */
export const createAnswer = (questionId: number, content: string) =>
  USE_MOCK
    ? mock.createAnswer(questionId, content)
    : request<ApiResponse<Answer>>("POST", `/api/questions/${questionId}/answers`, { content });

/* =========================
   점수 (학생)
========================= */

/**
 * 방의 수행평가별 내 제출 여부 / 점수
 * 서버: GET /api/assessments/classroom/{id}?status=all + GET /api/submissions/my
 * Response: ApiResponse<ScoreItem[]>
 */
export const getScores = (roomId: number) => (USE_MOCK ? mock.getScores(roomId) : server.getScores(roomId));
