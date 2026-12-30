import { FILE_UPLOAD, USE_MOCK } from "./client";
import * as mock from "./mock/roomMock";
import * as server from "./studentServer";
import { deleteRoomQna, fetchRoomQna, postRoomQuestion, postRoomReply, putRoomQna } from "./serverCommon";

// 방 상세 화면용 API (방 정보 / 수행평가 / 제출 / Q&A / 점수)
// 방 정보와 Q&A는 학생 / 선생님 화면이 같이 사용 — 서버가 토큰의 역할로 권한을 확인
// USE_MOCK이면 mock/roomMock.ts의 더미 응답,
// 아니면 studentServer.ts가 실제 서버에 요청하고 응답을 아래 타입 모양으로 바꿔서 돌려줌
// (Q&A 실제 서버 요청은 선생님 화면과 같이 쓰는 serverCommon.ts)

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

// 제출 방식: 링크 / 파일 / 수기 중 1개 이상 (선생님이 수행평가마다 고름, 예전 수행평가는 링크 + 파일)
// - 수기(PAPER): 종이 학습지처럼 직접 내는 것 → 학생은 링크·파일 없이 "제출했어요"만 누름
export type SubmissionMethod = "LINK" | "FILE" | "PAPER";
export const SUBMISSION_METHODS: SubmissionMethod[] = ["LINK", "FILE", "PAPER"]; // 화면에 보이는 순서
export const DEFAULT_SUBMISSION_TYPES: SubmissionMethod[] = ["LINK", "FILE"];
// 순서를 맞추고 겹친 것 / 모르는 값은 뺌 (비면 기본값)
export const normalizeSubmissionTypes = (list: readonly string[] | null | undefined): SubmissionMethod[] => {
  const picked = SUBMISSION_METHODS.filter((m) => list?.includes(m));
  return picked.length > 0 ? picked : DEFAULT_SUBMISSION_TYPES;
};

// 방 안의 수행평가 (학생 기준)
export type Assessment = {
  assessmentId: number;
  title: string;
  description: string;
  dueAt: string; // ISO "2026-07-15T14:59:00.000Z"
  submissionTypes: SubmissionMethod[];
  submitted: boolean; // 내가 제출했는지
  graded: boolean; // 선생님이 채점했는지 (채점 후엔 다시 제출 불가)
  // 선생님이 기각했고 아직 다시 안 냈으면 사유 + 다시 낼 수 있는 시한 (원래 마감과 기각 후 24시간 중 늦은 쪽)
  rejected: { reason: string; until: string } | null;
};

// 제출할 수 있는 마지막 시각: 기각돼서 시한이 늘었으면 그 시한, 아니면 원래 마감
export const openUntil = (a: Pick<Assessment, "dueAt" | "rejected">) =>
  a.rejected && new Date(a.rejected.until) > new Date(a.dueAt) ? a.rejected.until : a.dueAt;

// Q&A 답글
export type Answer = {
  answerId: number;
  content: string;
  authorName: string; // 실명 (선생님은 "OOO 선생님")
  fromTeacher: boolean; // 선생님 답변인지 (Q&A 페이지의 "답변 완료" / "답변 대기")
  createdAt: string; // ISO
  mine: boolean; // 내가 쓴 글인지 (수정 버튼용)
};

// Q&A 질문 (답글 포함)
export type Question = {
  questionId: number;
  content: string;
  authorName: string;
  createdAt: string; // ISO
  secret: boolean; // 비밀글 (작성자와 선생님에게만 보임)
  mine: boolean; // 내가 쓴 질문인지 (수정 / 삭제)
  // 비밀댓글(익명 질문): 다른 학생에게는 "익명", 선생님과 본인에게는 실명 + "(비밀댓글)" (authorName에 이미 반영돼서 옴)
  anonymous: boolean;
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

// 마감이 지난 수행평가에 제출 / 제출 취소하려 할 때 문구
export const CLOSED_MESSAGE = "마감된 수행평가는 제출할 수 없어요";

// 파일 제출 칸을 보일지 (실제 서버는 파일 저장소가 준비돼서 VITE_FILE_UPLOAD=true일 때만, client.ts 참고)
export const CAN_SUBMIT_FILE = FILE_UPLOAD;

// 한 번에 낼 수 있는 파일 수 / 파일 하나 크기 (서버 제한과 같음)
export const MAX_SUBMIT_FILES = 5;
export const MAX_SUBMIT_FILE_SIZE = 30 * 1024 * 1024;
export const FILE_TOO_BIG_MESSAGE = "파일은 하나에 30MB까지 낼 수 있어요";

// 제출할 때 보내는 값 (링크 / 새 파일 / 남겨 둔 파일 중 하나 이상)
export type SubmitBody = {
  link?: string;
  files?: File[]; // 새로 올릴 파일
  keepFileIds?: number[]; // 제출 취소 뒤 서버에 남은 파일 중 그대로 낼 것 (실제 서버만, 나머지 남은 파일은 지움)
  paper?: boolean; // 수기 제출: 링크·파일 없이 냄 (수기를 받는 수행평가만)
};

// 제출한 파일 하나
export type SubmittedFile = {
  name: string;
  url: string | null; // 내려받기 주소 (더미 데이터)
  fileId?: number; // 실제 서버 파일 번호 → 누를 때 openSubmissionFile로 주소를 받아 엶 (url, fileId 둘 다 없으면 이름만)
  size: number | null; // 바이트
};

// 내가 제출한 내용 (제출하기 칸의 미리보기)
export type MySubmission = {
  link: string | null;
  files: SubmittedFile[];
  submittedAt: string; // ISO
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
// 파일을 몇 개째 올리는 중인지 (done = 다 올린 수, total = 올릴 파일 수)
export type UploadProgress = (done: number, total: number) => void;

export const submitAssessment = (assessmentId: number, body: SubmitBody, onProgress?: UploadProgress) =>
  USE_MOCK
    ? mock.submitAssessment(assessmentId, body, onProgress)
    : server.submitAssessment(assessmentId, body, onProgress);

/**
 * 이 수행평가에 내가 제출한 내용 (링크 / 파일)
 * 서버: GET /api/submissions/my/{assessmentId}
 * Response: ApiResponse<MySubmission>  /  제출한 게 없으면 실패 응답
 */
export const getMySubmission = (assessmentId: number) =>
  USE_MOCK ? mock.getMySubmission(assessmentId) : server.getMySubmission(assessmentId);

/**
 * 제출 취소 - 마감 전, 채점 전에만
 * 서버: POST /api/submissions/my/{assessmentId}/cancel → 임시 저장(DRAFT)으로 되돌림 (미제출로 보임)
 * 더미: 내 제출물을 지움
 */
export const cancelSubmission = (assessmentId: number) =>
  USE_MOCK ? mock.cancelSubmission(assessmentId) : server.cancelSubmission(assessmentId);

/* =========================
   Q&A (학생 / 선생님 공용)
========================= */

/**
 * 방의 Q&A 목록 (답글 포함, 오래된 순)
 * 서버: GET /api/classrooms/{classroomId}/qna
 * Response: ApiResponse<Question[]>
 */
export const getQuestions = (roomId: number) =>
  USE_MOCK ? mock.getQuestions(roomId) : fetchRoomQna(roomId);

// 비밀댓글(익명 질문) 토글을 보여줄지
// - 서버가 isAnonymous를 지원함 (2026-12-22) → 기본으로 보임
// - 서버 쪽에 문제가 생기면 .env에 VITE_QNA_ANONYMOUS=false로 실제 서버에서만 숨김
//   (서버가 익명을 모르면 실명으로 등록된 뒤에야 알 수 있어서, 그 사이 친구들에게 이름이 보일 수 있음)
export const ANONYMOUS_QUESTION_ENABLED = USE_MOCK || import.meta.env.VITE_QNA_ANONYMOUS !== "false";

/**
 * 질문 등록 (학생)
 * 서버: POST /api/classrooms/{classroomId}/qna  { content, isAnonymous? }
 * - anonymous(비밀댓글): 다른 학생에게는 익명, 선생님과 본인에게는 실명 (serverCommon.ts 참고)
 * Response: ApiResponse<Question>
 */
export const createQuestion = (roomId: number, content: string, anonymous = false) =>
  USE_MOCK ? mock.createQuestion(roomId, content, anonymous) : postRoomQuestion(roomId, content, anonymous);

/**
 * 내 질문 내용 수정
 * 서버: PUT /api/classrooms/{classroomId}/qna/{qnaId}  { content } (작성자 본인만)
 * Response: ApiResponse<Question> (서버 응답이 비어 있으면 화면에서 내용만 바꿈)
 */
export const updateQuestion = (roomId: number, questionId: number, content: string) =>
  USE_MOCK ? mock.updateQuestion(roomId, questionId, content) : putRoomQna(roomId, questionId, content);

/**
 * 내 질문 삭제 (달린 답변 / 답글도 같이 지워짐)
 * 서버: DELETE /api/classrooms/{classroomId}/qna/{qnaId} (작성자 본인 또는 학급 선생님만)
 * Response: ApiResponse<null>
 */
export const deleteQuestion = (roomId: number, questionId: number) =>
  USE_MOCK ? mock.deleteQuestion(roomId, questionId) : deleteRoomQna(roomId, questionId);

/**
 * 답글 등록 (학생) - 선생님 답변은 teacher.ts의 answerRoomQuestion
 * 서버: POST /api/classrooms/{classroomId}/qna  { content, parentId: questionId }
 * Response: ApiResponse<Answer>
 */
export const createAnswer = (roomId: number, questionId: number, content: string) =>
  USE_MOCK ? mock.createAnswer(questionId, content) : postRoomReply(roomId, questionId, content);

/**
 * 내 답글 수정 / 삭제 (서버가 쓴 사람만 허용)
 * 서버: PUT / DELETE /api/classrooms/{classroomId}/qna/{answerId}
 */
export const updateAnswer = (roomId: number, answerId: number, content: string): Promise<{ data: { content: string } | null }> =>
  USE_MOCK ? mock.updateAnswer(roomId, answerId, content) : putRoomQna(roomId, answerId, content);

export const deleteAnswer = (roomId: number, answerId: number) =>
  USE_MOCK ? mock.deleteAnswer(roomId, answerId) : deleteRoomQna(roomId, answerId);

/* =========================
   점수 (학생)
========================= */

/**
 * 방의 수행평가별 내 제출 여부 / 점수
 * 서버: GET /api/assessments/classroom/{id}?status=all + GET /api/submissions/my
 * Response: ApiResponse<ScoreItem[]>
 */
export const getScores = (roomId: number) => (USE_MOCK ? mock.getScores(roomId) : server.getScores(roomId));
