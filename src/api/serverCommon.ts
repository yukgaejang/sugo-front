import { request, type ApiResponse } from "./client";
import { normalizeSubmissionTypes, type Answer, type Question, type SubmissionMethod } from "./room";
import type { ClassInfo } from "./student";
import { toDateTimeInput } from "../utils/date";

/* =========================================================
   실제 서버 API 공용 부분 (teacherServer.ts / studentServer.ts / Q&A는 room.ts·teacher.ts가 같이 사용)

   백엔드 명세: {VITE_API_BASE_URL}/swagger-ui/index.html  (Sugo API v0.1.0)
   - 서버 응답(Server* 타입)과 화면이 쓰는 모양으로 바꾸는 도우미
   - 인증 API를 뺀 나머지는 서버가 data만 바로 줌 → client.request가 { success, data }로 감싸줌
========================================================= */

/* =========================
   서버 응답 모양 (명세 그대로)
========================= */

export type ServerClassroom = {
  id: number;
  name: string; // 방 만들기에서 "2학년 1반 수학"처럼 보냄
  inviteCode: string;
  teacherId: number;
  teacherName: string;
  createdAt: string;
  studentCount?: number;
  ongoingAssessmentCount?: number;
  color?: string | null; // 내가 고른 방 색 (#RRGGBB, 안 골랐으면 null → 기본 노랑)
};

export type ServerClassroomOverview = {
  classroom: ServerClassroom;
  notices: unknown[];
  ongoingAssessments: ServerAssessment[];
};

export type ServerClassroomPreview = {
  id: number;
  name: string;
  teacherName: string;
  studentCount: number;
  alreadyJoined: boolean;
};

export type ServerAssessment = {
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
  submissionTypes?: SubmissionMethod[] | null; // 없으면 (예전 서버) submissionType으로, 그것도 없으면 링크 + 파일
  submissionType?: "LINK" | "FILE" | "BOTH" | null; // 예전 서버 (한 개만 고르던 때)
  createdAt: string;
};

// 서버 제출 방식 → 화면 순서대로 (예전 서버의 한 개짜리 값도 읽음)
export const toSubmissionTypes = (a: Pick<ServerAssessment, "submissionTypes" | "submissionType">) =>
  normalizeSubmissionTypes(
    a.submissionTypes?.length ? a.submissionTypes : a.submissionType === "LINK" || a.submissionType === "FILE" ? [a.submissionType] : null
  );

export type ServerSubmission = {
  id: number;
  assessmentId: number;
  assessmentTitle: string;
  studentId: number;
  studentName: string;
  linkUrl: string | null;
  files?: ServerSubmissionFile[]; // 올린 파일 (없으면 빈 배열)
  memo: string | null;
  status: "DRAFT" | "SUBMITTED";
  score: number | null;
  submittedAt: string | null;
  rejectReason?: string | null; // 기각 사유 (기각되고 아직 다시 안 냈을 때만)
  rejectedAt?: string | null;
  resubmitDeadline?: string | null; // 기각된 과제를 다시 낼 수 있는 시한
  createdAt: string;
  updatedAt: string;
};

export type ServerSubmissionFile = {
  id: number;
  fileName: string;
  size: number; // 바이트
};

/* =========================
   제출 파일 열기 (학생 미리보기 / 선생님 채점 화면 공용)
   GET /api/submissions/files/{fileId}/url → 5분 동안만 쓸 수 있는 내려받기 주소 (https://로 시작하는 전체 주소, 그대로 이동)
   - 주소가 금방 만료돼서 미리 받아 두지 않고, 누를 때마다 새로 받음
   - 주소를 기다린 뒤 새 창을 열면 팝업 차단에 걸려서, 누른 순간 빈 창을 먼저 열어 두고 주소가 오면 이동
========================= */

type ServerFileDownload = { url: string; fileName: string; expiresInSeconds: number };

export const openSubmissionFile = async (fileId: number) => {
  const win = window.open("", "_blank");
  try {
    const res = await request<ApiResponse<ServerFileDownload>>("GET", `/api/submissions/files/${fileId}/url`);
    const { url } = res.data;
    if (win) {
      win.opener = null;
      win.location.href = url;
    } else {
      window.location.href = url;
    }
  } catch (e) {
    win?.close();
    throw e;
  }
};

/* =========================
   변환 도우미
========================= */

// data만 바꿔서 다시 감쌈
export const mapData = <S, T>(res: ApiResponse<S>, fn: (data: S) => T): ApiResponse<T> => ({
  ...res,
  data: fn(res.data),
});

// 서버 날짜(시간대 없는 한국 시간 또는 ISO) → 화면에서 쓰는 ISO 문자열
export const toIso = (serverDate: string | null) =>
  serverDate ? new Date(serverDate).toISOString() : new Date(0).toISOString();

// 화면 ISO → 서버 LocalDateTime "YYYY-MM-DDTHH:mm:00" (브라우저 시간 기준)
export const toServerDate = (iso: string) => `${toDateTimeInput(iso)}:00`;

// "2학년 1반 수학" → { className: "2학년 1반", subject: "수학" } (형식이 다르면 이름 그대로)
// - 두 반이 같이 듣는 과목 "2학년 1·2반 수학"도 { className: "2학년 1·2반", subject: "수학" }
// - 우리 화면은 "·"로만 만들지만(classLabel), 다른 곳에서 "1,2반"처럼 쉼표로 만든 이름도 같이 읽음
export const splitClassroomName = (name: string) => {
  const match = name.match(/^(\d+학년\s*\d+(?:\s*[·,]\s*\d+)*반)\s+(.+)$/);
  return match ? { className: match[1], subject: match[2] } : { className: name, subject: "" };
};

// 임시 저장(DRAFT)이 아닌 최종 제출인지
export const isSubmitted = (s: ServerSubmission) => s.status === "SUBMITTED";

/* =========================
   초대 코드로 학급 미리보기 (학생 / 선생님 공용)
   GET /api/classrooms/preview?inviteCode=
========================= */

export const findClassByCode = async (code: string): Promise<ApiResponse<ClassInfo>> => {
  const res = await request<ApiResponse<ServerClassroomPreview>>(
    "GET",
    `/api/classrooms/preview?inviteCode=${encodeURIComponent(code)}`
  );
  return mapData(res, (p) => ({ roomId: p.id, name: p.name, subject: splitClassroomName(p.name).subject }));
};

/* =========================
   내 방 색 바꾸기 (학생 / 선생님 공용, 사람마다 따로 저장)
   PUT /api/classrooms/{classroomId}/color  { color: "#RRGGBB" | null }  null이면 기본 색으로
   - 고른 색은 GET /api/classrooms/my 의 color로 받음
========================= */

export const putClassroomColor = (roomId: number, color: string | null) =>
  request<ApiResponse<ServerClassroom>>("PUT", `/api/classrooms/${roomId}/color`, { color });

/* =========================
   방 Q&A (학생 / 선생님 공용)
   GET  /api/classrooms/{id}/qna   질문 목록 (답글은 replies, 비밀글은 작성자와 선생님에게만 옴)
   POST /api/classrooms/{id}/qna   { content, parentId? }  parentId 없으면 질문, 있으면 그 질문에 답글 / 답변
   PUT    /api/classrooms/{id}/qna/{qnaId}  { content }  작성자 본인만 수정
   DELETE /api/classrooms/{id}/qna/{qnaId}  작성자 본인 또는 학급 선생님만 (질문을 지우면 답변도 같이 지워짐)
   비밀댓글(익명 질문): POST에 isAnonymous: true (학생 글만) → 응답 anonymous: true
     writerName은 다른 학생에게는 "익명"(서버가 가림), 선생님과 작성자 본인에게는 실명
   (서버의 isSecret은 "작성자와 선생님에게만 보임"이라 다른 기능 - 여기서는 안 씀)
   - 서버는 질문을 최신순으로 주지만 화면은 오래된 순(새 글이 아래)이라 다시 정렬
   - 작성자는 실명으로 표시 (선생님은 "OOO 선생님")
========================= */

type ServerQna = {
  id: number;
  classroomId: number;
  assessmentId: number | null;
  assessmentTitle: string | null;
  writerId: number;
  writerName: string;
  writerRole: string; // "STUDENT" | "TEACHER"
  mine: boolean; // 내가 쓴 글인지 (수정 / 삭제 버튼용)
  anonymous?: boolean; // 비밀댓글(익명 질문) - 서버 지원 전에는 안 옴
  content: string;
  secret: boolean; // 비밀글 (작성자와 선생님에게만 보임)
  parentId: number | null; // 답글이면 질문 id
  replies: ServerQna[] | null; // 답글 (오래된 순)
  createdAt: string;
};

const isTeacherWriter = (q: ServerQna) => q.writerRole?.toUpperCase().includes("TEACHER") ?? false;
const qnaAuthor = (q: ServerQna) => (isTeacherWriter(q) ? `${q.writerName} 선생님` : q.writerName);

const byCreatedAt = (a: ServerQna, b: ServerQna) => a.createdAt.localeCompare(b.createdAt);

const toAnswer = (q: ServerQna): Answer => ({
  answerId: q.id,
  content: q.content,
  authorName: qnaAuthor(q),
  fromTeacher: isTeacherWriter(q),
  mine: q.mine === true,
  createdAt: toIso(q.createdAt),
});

// 비밀댓글 작성자 표시: 서버가 이름을 가렸으면(다른 학생) "익명", 실명이 왔으면(선생님 / 본인) "실명 (비밀댓글)"
export const ANONYMOUS_NAME = "익명";
const questionAuthor = (q: ServerQna) => {
  if (q.anonymous !== true) return qnaAuthor(q);
  const masked = !q.writerName || q.writerName === ANONYMOUS_NAME;
  if (masked) return q.mine ? `${ANONYMOUS_NAME} (나)` : ANONYMOUS_NAME;
  return `${q.writerName} (비밀댓글)`;
};

// 익명 질문에 작성자 본인이 단 답글도 질문과 똑같이 가림 (답글 이름으로 누군지 짐작되지 않게)
// - 서버가 답글 이름까지 가려 주면 그대로 "익명"이 옴 / writerId가 같은지로 본인 답글을 찾음
const replyAuthor = (reply: ServerQna, question: ServerQna) => {
  const byAuthor = question.anonymous === true && !isTeacherWriter(reply) && reply.writerId === question.writerId;
  return byAuthor ? questionAuthor({ ...reply, anonymous: true }) : qnaAuthor(reply);
};

const toQuestion = (q: ServerQna): Question => ({
  questionId: q.id,
  content: q.content,
  authorName: questionAuthor(q),
  createdAt: toIso(q.createdAt),
  secret: q.secret ?? false,
  mine: q.mine === true,
  anonymous: q.anonymous === true,
  answers: [...(q.replies ?? [])].sort(byCreatedAt).map((r) => ({ ...toAnswer(r), authorName: replyAuthor(r, q) })),
});

export const fetchRoomQna = async (roomId: number): Promise<ApiResponse<Question[]>> => {
  const res = await request<ApiResponse<ServerQna[]>>("GET", `/api/classrooms/${roomId}/qna`);
  return mapData(res, (list) => [...list].sort(byCreatedAt).map(toQuestion));
};

// 질문 등록 (학생)
// TODO: 비밀글 쓰기 - 화면에 비밀글 선택이 생기면 { content, isSecret } 로 보내기
export const postRoomQuestion = async (
  roomId: number,
  content: string,
  anonymous = false
): Promise<ApiResponse<Question>> => {
  const res = await request<ApiResponse<ServerQna>>("POST", `/api/classrooms/${roomId}/qna`, {
    content,
    ...(anonymous && { isAnonymous: true }),
  });
  // 방금 내가 쓴 질문 → 서버가 mine을 안 줘도 바로 삭제 버튼이 보이게
  return mapData(res, (q) => ({ ...toQuestion(q), mine: true }));
};

// 질문 / 답변 내용 수정 (응답에 글이 오면 그걸로, 비어 있으면 null → 화면에서 내용만 바꿈)
export const putRoomQna = async (roomId: number, qnaId: number, content: string): Promise<ApiResponse<Question | null>> => {
  const res = await request<ApiResponse<ServerQna | null>>("PUT", `/api/classrooms/${roomId}/qna/${qnaId}`, { content });
  return mapData(res, (q) => (q && typeof q === "object" && "id" in q ? toQuestion(q) : null));
};

// 질문 / 답변 삭제
export const deleteRoomQna = (roomId: number, qnaId: number) =>
  request<ApiResponse<null>>("DELETE", `/api/classrooms/${roomId}/qna/${qnaId}`);

// 질문에 다는 글 (학생 답글 / 선생님 답변 공용, 서버가 토큰의 역할로 구분)
export const postRoomReply = async (
  roomId: number,
  questionId: number,
  content: string
): Promise<ApiResponse<Answer>> => {
  const res = await request<ApiResponse<ServerQna>>("POST", `/api/classrooms/${roomId}/qna`, {
    content,
    parentId: questionId,
  });
  return mapData(res, (q) => ({ ...toAnswer(q), mine: true })); // 방금 내가 쓴 글
};
