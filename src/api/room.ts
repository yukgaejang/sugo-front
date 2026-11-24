import { request, USE_MOCK, type ApiResponse } from "./client";
import * as mock from "./mock/roomMock";

// 방 상세 화면용 API (방 정보 / 수행평가 / 제출 / Q&A / 점수)
// 방 정보와 Q&A는 학생 / 선생님 화면이 같이 사용 — 서버가 토큰의 역할로 권한을 확인
// USE_MOCK이면 mock/roomMock.ts의 더미 응답, 아니면 실제 서버 요청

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
export type ScoreItem = {
  assessmentId: number;
  title: string;
  submittedCount: number; // 반 전체 제출 수
  totalCount: number; // 반 학생 수
  submitted: boolean;
  score: number | null;
};

// 제출할 때 보내는 값 (링크 / 파일 중 하나 이상)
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
 * GET /api/rooms/{roomId}
 * Request : 없음
 * Response: ApiResponse<RoomDetail>  /  참여하지 않은 방이면 실패 응답
 */
export const getRoom = (roomId: number) =>
  USE_MOCK
    ? mock.getRoom(roomId)
    : request<ApiResponse<RoomDetail>>("GET", `/api/rooms/${roomId}`);

/**
 * 방의 수행평가 목록 (학생 토큰이면 submitted = 내 제출 여부)
 * GET /api/rooms/{roomId}/assessments
 * Request : 없음
 * Response: ApiResponse<Assessment[]>
 */
export const getAssessments = (roomId: number) =>
  USE_MOCK
    ? mock.getAssessments(roomId)
    : request<ApiResponse<Assessment[]>>("GET", `/api/rooms/${roomId}/assessments`);

/* =========================
   제출 (학생)
========================= */

/**
 * 수행평가 제출 (다시 제출하면 이전 제출물을 바꾸고 점수 초기화)
 * POST /api/assessments/{assessmentId}/submissions
 * Request : multipart/form-data { link?: string, file?: File }
 * Response: ApiResponse<SubmissionResult>  /  마감 후면 실패 응답
 */
export const submitAssessment = (assessmentId: number, body: SubmitBody) => {
  if (USE_MOCK) return mock.submitAssessment(assessmentId, body);

  const formData = new FormData();
  if (body.link) formData.append("link", body.link);
  if (body.file) formData.append("file", body.file);

  return request<ApiResponse<SubmissionResult>>(
    "POST",
    `/api/assessments/${assessmentId}/submissions`,
    formData
  );
};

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
 * GET /api/rooms/{roomId}/scores
 * Request : 없음
 * Response: ApiResponse<ScoreItem[]>
 */
export const getScores = (roomId: number) =>
  USE_MOCK
    ? mock.getScores(roomId)
    : request<ApiResponse<ScoreItem[]>>("GET", `/api/rooms/${roomId}/scores`);
