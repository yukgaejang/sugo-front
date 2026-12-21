import type { AiAnswer, SimilarQuestion } from "../ai";
import { db, fail, findAssessment, findRoom, isTeacherUser, loginRequired, me, ok } from "./db";

/* =========================================================
   AI에게 물어보기 - 더미 응답
   실제 서버처럼 12~17초 뒤에 답함 (로딩 화면 확인용)
========================================================= */

const MIN_DELAY = 12_000;
const MAX_DELAY = 17_000;

const sampleAnswer = (question: string) => `질문: **${question}**

이 답변은 더미 데이터예요. 실제 서버에 연결하면 AI가 수행평가와 질문 내용을 보고 답해 줘요.

1. **먼저 질문을 짧게 정리해 보기**
   무엇이 궁금한지 한 문장으로 적어 보면 답을 찾기 쉬워요.

2. **수행평가 안내 다시 읽기**
   채점 기준이나 제출 방법은 대부분 안내에 적혀 있어요.

공식도 이렇게 보여요: $x^2 - 1 = (x+1)(x-1)$

\\[ \\frac{a}{b} + \\frac{c}{d} = \\frac{ad + bc}{bd} \\]

정확한 기준은 선생님 답변을 꼭 확인해 주세요.`;

export const askAi = (roomId: number, question: string, assessmentId: number | null) => {
  const user = me();
  if (!user) return loginRequired();
  if (!findRoom(roomId)) return fail("존재하지 않는 방입니다");
  // 서버처럼 다른 방의 수행평가면 막음
  if (assessmentId !== null && findAssessment(assessmentId)?.roomId !== roomId) {
    return fail("해당 학급의 수행평가가 아닙니다.");
  }

  const delay = MIN_DELAY + Math.random() * (MAX_DELAY - MIN_DELAY);
  return new Promise<{ success: boolean; code: string; message: string; data: AiAnswer }>((resolve) =>
    setTimeout(
      () =>
        resolve({
          success: true,
          code: "OK",
          message: "성공",
          data: {
            answer: sampleAnswer(question),
            notice: "AI 답변은 틀릴 수 있어요. 중요한 내용은 선생님께 확인하세요.",
          },
        }),
      delay
    )
  );
};

/* =========================
   비슷한 질문 찾기 - 더미
   AI 대신 글자 두 개씩 묶어서 얼마나 겹치는지로 비슷한 질문을 최대 3개 고름
   (비밀글은 쓴 사람과 선생님에게만 후보, 서버처럼 1~3초 걸림)
========================= */

const bigrams = (text: string) => {
  const t = text.replace(/[\s?!.,~]/g, "");
  const set = new Set<string>();
  for (let i = 0; i < t.length - 1; i++) set.add(t.slice(i, i + 2));
  return set;
};

const similarity = (a: Set<string>, b: Set<string>) => {
  if (a.size === 0 || b.size === 0) return 0;
  let same = 0;
  a.forEach((x) => b.has(x) && same++);
  return same / Math.min(a.size, b.size);
};

export const findSimilar = async (roomId: number, content: string) => {
  const user = me();
  if (!user) return loginRequired();
  if (!findRoom(roomId)) return fail("존재하지 않는 방입니다");

  const mine = bigrams(content);
  const found: SimilarQuestion[] = db.questions
    .filter((q) => q.roomId === roomId)
    .filter((q) => !q.secret || user.role === "TEACHER" || q.authorId === user.userId)
    .map((q) => ({ q, score: similarity(mine, bigrams(q.content)) }))
    .filter((x) => x.score >= 0.4)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ q }) => ({
      questionId: q.questionId,
      content: q.content,
      answered: q.answers.some((a) => isTeacherUser(a.authorId)),
    }));

  await new Promise((r) => setTimeout(r, 1000 + Math.random() * 2000));
  return ok(found);
};
