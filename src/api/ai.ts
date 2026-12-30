import { USE_MOCK, request, type ApiResponse } from "./client";
import * as mock from "./mock/aiMock";

/* =========================================================
   AI에게 물어보기 (학생 Q&A 페이지)

   서버: POST /api/classrooms/{classroomId}/qna/ai/chat
     Request : { messages: [{ role: "user" | "ai", content }], assessmentId? }
               (서버는 대화를 저장하지 않음 → 질문 하나만 보내면 한 번 묻고 끝)
               assessmentId: 그 수행평가 내용(마감일, 설명 등)을 보고 답함. 학급 전체 질문이면 빼고 보냄
               (다른 학급의 수행평가 id면 서버가 400)
     Response: { answer, aiGenerated, notice }
   - 응답까지 12~17초 걸림 → 화면에서 로딩을 길게 보여줌
   - 사용 제한: 한 사람당 1분에 5번, 하루 30번 (넘으면 서버가 429)
     → 이 브라우저에서 보낸 횟수를 세어서, 1분 제한은 보내기 전에 미리 막음 (기다렸다가 실패하지 않게)
========================================================= */

export const AI_PER_MINUTE = 5;
export const AI_PER_DAY = 30;

export type AiAnswer = {
  answer: string; // 마크다운
  notice: string | null; // 답변 아래 작은 안내 문구 (서버가 줌)
};

type ServerAiAnswer = { answer: string; aiGenerated: boolean; notice: string | null };

const askServer = async (
  roomId: number,
  question: string,
  assessmentId: number | null,
  signal?: AbortSignal
): Promise<ApiResponse<AiAnswer>> => {
  const res = await request<ApiResponse<ServerAiAnswer>>(
    "POST",
    `/api/classrooms/${roomId}/qna/ai/chat`,
    {
      messages: [{ role: "user", content: question }],
      ...(assessmentId !== null && { assessmentId }),
    },
    signal
  );
  return { ...res, data: { answer: res.data.answer, notice: res.data.notice ?? null } };
};

// assessmentId: 어떤 수행평가에 대한 질문인지 (null = 학급 전체)
// signal: "그만 기다리기" / 다시 물어보기 때 요청을 끊음 (사용 횟수는 서버가 이미 셈)
export const askAi = (roomId: number, question: string, assessmentId: number | null, signal?: AbortSignal) =>
  USE_MOCK ? mock.askAi(roomId, question, assessmentId) : askServer(roomId, question, assessmentId, signal);

/* =========================
   사용 횟수 (이 브라우저 기준, 사용자별로 localStorage에 보낸 시각을 저장)
   - 서버가 진짜 기준이라 다른 기기에서 쓴 횟수는 모름 → 하루 제한은 서버 429로도 한 번 더 확인
   - 하루 제한은 서버처럼 자정이 아니라 최근 24시간 기준
========================= */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const storageKey = (userId: number) => `sugo-ai-uses-${userId}`;

const readUses = (userId: number): number[] => {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey(userId)) ?? "[]");
    return Array.isArray(list) ? list.filter((t): t is number => typeof t === "number") : [];
  } catch {
    return [];
  }
};

// 지금 AI에게 물어볼 수 있는지
//   ok: 가능 / minute: 1분 제한 (retryAt에 다시 가능) / day: 최근 24시간 동안 다 씀
export type AiQuota =
  | { state: "ok" }
  | { state: "minute"; retryAt: number }
  | { state: "day" };

export const checkAiQuota = (userId: number, now = Date.now()): AiQuota => {
  const uses = readUses(userId);
  const lastDay = uses.filter((t) => t > now - DAY);
  if (lastDay.length >= AI_PER_DAY) return { state: "day" };

  const lastMinute = uses.filter((t) => t > now - MINUTE).sort((a, b) => a - b);
  if (lastMinute.length >= AI_PER_MINUTE) return { state: "minute", retryAt: lastMinute[0] + MINUTE };

  return { state: "ok" };
};

// 보낼 때 한 번 셈 (응답을 기다리다 닫아도 서버는 이미 셌으므로)
export const recordAiUse = (userId: number, now = Date.now()) => {
  const keep = readUses(userId).filter((t) => t > now - DAY);
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify([...keep, now]));
  } catch {
    // 저장 못 해도 서버가 막아 줌
  }
};

// 서버가 하루치를 다 썼다고 하면(429) 이 브라우저 기록도 하루치로 채워 둠 → 새로고침해도 바로 안내
// - 서버가 언제 다시 풀어 줄지는 모르므로(다른 기기 사용분 포함), 채운 기록은 1시간 뒤에 24시간 창을 벗어나게 함
//   → 1시간 뒤에는 다시 서버에 물어봄
export const markAiDayUsedUp = (userId: number, now = Date.now()) => {
  const lastDay = readUses(userId).filter((t) => t > now - DAY);
  const fill = Array.from({ length: Math.max(0, AI_PER_DAY - lastDay.length) }, () => now - DAY + HOUR);
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify([...lastDay, ...fill]));
  } catch {
    // 무시
  }
};

/* =========================
   비슷한 질문 찾기 (질문 등록 직전에 한 번)
   서버: POST /api/classrooms/{classroomId}/qna/ai/similar
     Request : { content, assessmentId? }
     Response: [{ id, content, answered }]  최대 3개, 없으면 []
   - 비밀글은 작성자 본인과 선생님에게만 후보로 나옴
   - answered: 선생님 답변이 달렸는지
   - 부를 때마다 AI 사용 횟수 1회 차감 (방에 질문이 하나도 없으면 차감 없음)
     → 글자를 칠 때마다가 아니라 "질문 등록"을 눌렀을 때만 부름
========================= */

export type SimilarQuestion = {
  questionId: number;
  content: string;
  answered: boolean;
};

type ServerSimilar = { id: number; content: string; answered: boolean };

const findSimilarServer = async (roomId: number, content: string): Promise<ApiResponse<SimilarQuestion[]>> => {
  const res = await request<ApiResponse<ServerSimilar[]>>("POST", `/api/classrooms/${roomId}/qna/ai/similar`, {
    content,
  });
  const list = Array.isArray(res.data) ? res.data : [];
  return {
    ...res,
    data: list.map((q) => ({ questionId: q.id, content: q.content, answered: q.answered === true })),
  };
};

export const findSimilarQuestions = (roomId: number, content: string) =>
  USE_MOCK ? mock.findSimilar(roomId, content) : findSimilarServer(roomId, content);
