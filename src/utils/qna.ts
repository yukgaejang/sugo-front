import type { Answer, Question } from "../api/room";

// 방금 단 답글 / 답변을 질문에 붙임
// - 내 익명 질문에 단 답글은 새로고침 전에도 "내 이름 (비밀댓글)"로 (목록을 다시 받을 때와 같게)
//   실제 서버 응답은 이름만 와서 붙이고, 더미는 이미 붙어 와서 그대로
export const withAnswer = (q: Question, answer: Answer): Question => ({
  ...q,
  answers: [
    ...q.answers,
    q.anonymous && q.mine && !answer.authorName.endsWith("(비밀댓글)")
      ? { ...answer, authorName: `${answer.authorName} (비밀댓글)` }
      : answer,
  ],
});

// 선생님 답변이 하나라도 있으면 "답변 완료" (학생끼리 단 답글만 있으면 아직 대기)
export const isAnswered = (q: Question) => q.answers.some((a) => a.fromTeacher);
