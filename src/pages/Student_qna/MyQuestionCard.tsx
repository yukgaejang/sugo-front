import { useLayoutEffect, useRef, useState } from "react";
import { updateQuestion, type Question } from "../../api/room";
import QuestionDeleteModal from "../../components/common/QuestionDeleteModal";
import { timeAgo } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";

const MAX_LENGTH = 1000; // 서버 Q&A 글자 수 제한 (AskCard와 같음)

type Props = {
  roomId: number;
  question: Question;
  onBack: () => void; // "새 질문 쓰기" → 오른쪽을 질문 쓰는 칸으로
  onUpdated: (question: Question) => void; // 수정 성공 → 왼쪽 목록에도 반영
  onDeleted: (questionId: number) => void; // 삭제 성공 → 목록에서 빼고 질문 쓰는 칸으로
};

// 오른쪽: 왼쪽 목록에서 누른 "내 질문" 전체 보기 + 수정 / 삭제 + 달린 답변
function MyQuestionCard({ roomId, question, onBack, onUpdated, onDeleted }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(question.content);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const answered = question.answers.some((a) => a.fromTeacher);
  const content = draft.trim();
  const changed = content !== "" && content !== question.content;

  // 수정 칸 높이를 글 길이에 맞춤 (AskCard 입력칸과 같은 방식)
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [draft, editing]);

  const startEdit = () => {
    setDraft(question.content);
    setError("");
    setEditing(true);
  };

  const save = async () => {
    if (!changed || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await updateQuestion(roomId, question.questionId, content);
      // 내용만 바꿈 - 응답으로 통째로 바꾸면 응답에 replies / mine이 없을 때 답변이 사라지거나 카드가 닫힘
      onUpdated({ ...question, content: res.data?.content ?? content });
      setEditing(false);
    } catch (e) {
      setError(getErrorMessage(e, "질문을 수정하지 못했어요"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card qna-ask-card my-question-card" aria-labelledby="my-question-title">
      <div className="my-question-top">
        <h2 id="my-question-title" className="qna-card-title">
          내 질문
        </h2>
        <button type="button" className="my-question-back" onClick={onBack}>
          새 질문 쓰기 ›
        </button>
      </div>

      <p className="my-question-meta">
        <span className={`qna-status ${answered ? "done" : "waiting"}`}>{answered ? "답변 완료" : "답변 대기"}</span>
        <span>{timeAgo(question.createdAt)}</span>
        {question.anonymous && <span className="my-question-secret">비밀댓글 · 친구들에게는 익명</span>}
        {question.secret && <span className="my-question-secret">🔒 비밀글</span>}
      </p>

      {editing ? (
        <textarea
          ref={inputRef}
          className="qna-ask-input my-question-input"
          value={draft}
          maxLength={MAX_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="질문 고치기"
          autoFocus
        />
      ) : (
        <p className="my-question-content">{question.content}</p>
      )}

      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}

      <div className="my-question-actions">
        {editing ? (
          <>
            <button type="button" className="my-question-button" onClick={() => setEditing(false)} disabled={saving}>
              취소
            </button>
            <button type="button" className="my-question-button primary" onClick={save} disabled={!changed || saving}>
              {saving ? "저장 중..." : "저장"}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="my-question-button" onClick={startEdit}>
              수정
            </button>
            <button type="button" className="my-question-button danger" onClick={() => setDeleting(true)}>
              삭제
            </button>
          </>
        )}
      </div>

      {/* 달린 답변 (길면 이 안에서 스크롤) */}
      <div className="my-question-answers">
        <h3 className="my-question-answers-title">답변 {question.answers.length}</h3>
        {question.answers.length === 0 ? (
          <p className="qna-no-answer">아직 답변이 없어요. 선생님이 답변하면 여기에 보여요.</p>
        ) : (
          question.answers.map((a) => (
            <div key={a.answerId} className={`qna-answer ${a.fromTeacher ? "teacher" : ""}`}>
              <p className="qna-answer-meta">
                {a.authorName} · {timeAgo(a.createdAt)}
              </p>
              <p className="qna-answer-content">{a.content}</p>
            </div>
          ))
        )}
      </div>

      {deleting && (
        <QuestionDeleteModal
          roomId={roomId}
          question={question}
          onDeleted={onDeleted}
          onClose={() => setDeleting(false)}
        />
      )}
    </section>
  );
}

export default MyQuestionCard;
