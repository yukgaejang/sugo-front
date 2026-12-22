import { useEffect, useRef, useState } from "react";
import type { Question } from "../../api/room";
import QuestionDeleteModal from "../../components/common/QuestionDeleteModal";
import { timeAgo } from "../../utils/date";

// 선생님 답변이 하나라도 있으면 "답변 완료" (학생끼리 단 답글만 있으면 아직 대기)
const isAnswered = (q: Question) => q.answers.some((a) => a.fromTeacher);

type Tab = "all" | "answered" | "waiting";

const TABS: { key: Tab; label: string; empty: string }[] = [
  { key: "all", label: "전체", empty: "아직 등록된 질문이 없어요" },
  { key: "answered", label: "답변 완료", empty: "답변이 달린 질문이 없어요" },
  { key: "waiting", label: "답변 대기", empty: "답변을 기다리는 질문이 없어요" },
];

type Props = {
  roomId: number;
  questions: Question[];
  onDeleted: (questionId: number) => void; // 내 질문 삭제 성공 → 목록에서 빼기
  focus?: { questionId: number; n: number } | null; // 바깥(비슷한 질문)에서 이 질문을 펼쳐 달라고 할 때
};

// 왼쪽: 질문 목록 (최신순) + 전체 / 답변 완료 / 답변 대기 탭, 질문을 누르면 아래로 펼쳐서 답변을 보여줌
function QuestionList({ roomId, questions, onDeleted, focus = null }: Props) {
  const [tab, setTab] = useState<Tab>("all");
  const [openId, setOpenId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Question | null>(null); // 삭제 확인 팝업을 연 내 질문
  const listRef = useRef<HTMLUListElement>(null);

  // 비슷한 질문을 눌렀을 때: 전체 탭으로 바꾸고 그 질문을 펼침 (그리는 중에 바로 맞춤)
  const [seenFocus, setSeenFocus] = useState(focus);
  if (focus !== seenFocus) {
    setSeenFocus(focus);
    if (focus) {
      setTab("all");
      setOpenId(focus.questionId);
    }
  }

  // 펼친 질문이 보이게 스크롤하고, 키보드 포커스도 옮김
  useEffect(() => {
    if (!focus) return;
    const head = listRef.current?.querySelector<HTMLButtonElement>(`[data-question-id="${focus.questionId}"]`);
    head?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    head?.focus({ preventScroll: true });
  }, [focus]);

  const sorted = [...questions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const lists: Record<Tab, Question[]> = {
    all: sorted,
    answered: sorted.filter(isAnswered),
    waiting: sorted.filter((q) => !isAnswered(q)),
  };
  const shown = lists[tab];

  return (
    <section className="card qna-list-card" aria-labelledby="qna-list-title">
      <h2 id="qna-list-title" className="qna-card-title">
        질문 {questions.length}
      </h2>

      <div className="qna-tabs" role="group" aria-label="질문 보기">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={tab === t.key ? "active" : ""}
            aria-pressed={tab === t.key}
            onClick={() => setTab(t.key)}
          >
            {t.label} {lists[t.key].length}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="qna-list-empty">{TABS.find((t) => t.key === tab)!.empty}</p>
      ) : (
        <ul className="qna-questions" ref={listRef}>
          {shown.map((q) => {
            const done = isAnswered(q);
            const open = openId === q.questionId;
            return (
              <li key={q.questionId} className={`qna-question ${open ? "open" : ""}`}>
                <button
                  type="button"
                  className="qna-question-head"
                  data-question-id={q.questionId}
                  onClick={() => setOpenId(open ? null : q.questionId)}
                  aria-expanded={open}
                >
                  <span className="qna-question-text">
                    <span className="qna-question-title">
                      {q.secret && <span aria-label="비밀글">🔒 </span>}
                      {q.content}
                    </span>
                    <span className="qna-question-time">{timeAgo(q.createdAt)}</span>
                  </span>
                  <span className={`qna-status ${done ? "done" : "waiting"}`}>{done ? "답변 완료" : "답변 대기"}</span>
                </button>

                {open && (
                  <div className="qna-question-body">
                    {q.answers.length === 0 ? (
                      <p className="qna-no-answer">아직 답변이 없어요. 선생님이 답변하면 여기에 보여요.</p>
                    ) : (
                      q.answers.map((a) => (
                        <div key={a.answerId} className={`qna-answer ${a.fromTeacher ? "teacher" : ""}`}>
                          <p className="qna-answer-meta">
                            {a.authorName} · {timeAgo(a.createdAt)}
                          </p>
                          <p className="qna-answer-content">{a.content}</p>
                        </div>
                      ))
                    )}
                    {/* 내가 쓴 질문만 삭제 (펼친 질문 아래, 제목 줄은 펼치기 버튼이라 그 안에 못 넣음) */}
                    {q.mine && (
                      <button type="button" className="qna-question-delete" onClick={() => setDeleting(q)}>
                        질문 삭제
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {deleting && (
        <QuestionDeleteModal
          roomId={roomId}
          question={deleting}
          onDeleted={(questionId) => {
            if (openId === questionId) setOpenId(null);
            onDeleted(questionId);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  );
}

export default QuestionList;
