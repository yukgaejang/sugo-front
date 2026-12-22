import { useEffect, useRef, useState } from "react";
import type { Question } from "../../api/room";
import { timeAgo } from "../../utils/date";
import { isAnswered } from "../../utils/qna";

type Tab = "all" | "answered" | "waiting";

const TABS: { key: Tab; label: string; empty: string }[] = [
  { key: "all", label: "전체", empty: "아직 등록된 질문이 없어요" },
  { key: "answered", label: "답변 완료", empty: "답변이 달린 질문이 없어요" },
  { key: "waiting", label: "답변 대기", empty: "답변을 기다리는 질문이 없어요" },
];

type Props = {
  questions: Question[];
  selectedId: number | null; // 오른쪽에 크게 보고 있는 질문
  onSelect: (questionId: number) => void; // 질문을 누르면 오른쪽에서 전체 보기 / 답글 (내 질문은 수정 / 삭제도)
  showAuthor?: boolean; // 시간 앞에 쓴 사람 이름 (선생님 페이지)
  focus?: { questionId: number; n: number } | null; // 바깥(비슷한 질문)에서 이 질문이 목록에 보이게 해 달라고 할 때
};

// 왼쪽: 질문 목록 (최신순) + 전체 / 답변 완료 / 답변 대기 탭
// - 누르면 오른쪽 칸에 크게 (QuestionDetailCard)
function QuestionList({ questions, selectedId, onSelect, showAuthor = false, focus = null }: Props) {
  const [tab, setTab] = useState<Tab>("all");
  const listRef = useRef<HTMLUListElement>(null);

  // 비슷한 질문을 눌렀을 때: 전체 탭으로 바꿈 (그리는 중에 바로 맞춤)
  const [seenFocus, setSeenFocus] = useState(focus);
  if (focus !== seenFocus) {
    setSeenFocus(focus);
    if (focus) setTab("all");
  }

  // 그 질문이 보이게 스크롤하고, 키보드 포커스도 옮김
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
            const selected = selectedId === q.questionId;
            return (
              <li
                key={q.questionId}
                className={`qna-question ${selected ? "selected" : ""}`}
              >
                <button
                  type="button"
                  className="qna-question-head"
                  data-question-id={q.questionId}
                  onClick={() => onSelect(q.questionId)}
                  aria-current={selected || undefined}
                >
                  <span className="qna-question-text">
                    <span className="qna-question-title">
                      {q.secret && <span aria-label="비밀글">🔒 </span>}
                      {q.content}
                    </span>
                    <span className="qna-question-time">
                      {q.mine && <span className="qna-mine-tag">내 질문{q.anonymous ? " · 비밀댓글" : ""}</span>}
                      {showAuthor && `${q.authorName} · `}
                      {timeAgo(q.createdAt)}
                    </span>
                  </span>
                  <span className={`qna-status ${done ? "done" : "waiting"}`}>{done ? "답변 완료" : "답변 대기"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default QuestionList;
