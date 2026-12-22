import { useState } from "react";
import { Link } from "react-router-dom";
import type { ApiResponse } from "../../api/client";
import { createAnswer, createQuestion, type Answer, type Question } from "../../api/room";
import { timeAgo } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";
import QuestionDeleteModal from "./QuestionDeleteModal";
import "./qna.css";

type Props = {
  roomId: number;
  questions: Question[];
  onChange: (update: (prev: Question[]) => Question[]) => void;
  // student: 아래 입력창 = 질문 등록, ↵ = 그 질문에 답글
  // teacher: ↵ = 답변할 질문 선택, 아래 입력창 = 선택한 질문에 답변
  mode?: "student" | "teacher";
  // 답글 / 답변 등록 함수 (선생님 방은 teacher.ts의 answerRoomQuestion을 넘김, 안 넘기면 room.ts의 createAnswer)
  answer?: (questionId: number, content: string) => Promise<ApiResponse<Answer>>;
  // 오른쪽 위 "전체 보기 ›" 링크 (학생 방 → Q&A 페이지, 안 넘기면 안 보임)
  moreTo?: string;
};

function ReplyIcon() {
  return (
    <svg className="qna-reply-icon" width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M22 7v6.5a2.5 2.5 0 01-2.5 2.5H6M10.5 11.5L6 16l4.5 4.5" stroke="#000000" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function QnA({
  roomId,
  questions,
  onChange,
  mode = "student",
  answer = (questionId, content) => createAnswer(roomId, questionId, content),
  moreTo,
}: Props) {
  const isTeacher = mode === "teacher";

  const [text, setText] = useState("");
  // 학생: 답글 입력창을 연 질문 id / 선생님: 답변할 질문 id (처음엔 아직 답변 없는 첫 질문)
  const [replyTo, setReplyTo] = useState<number | null>(() =>
    isTeacher ? (questions.find((q) => q.answers.length === 0)?.questionId ?? null) : null
  );
  const [replyText, setReplyText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<Question | null>(null); // 삭제 확인 팝업을 연 내 질문

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (content === "" || loading) return;

    setLoading(true);
    setError("");
    try {
      const res = await createQuestion(roomId, content);
      onChange((prev) => [...prev, res.data]);
      setText("");
    } catch (err) {
      setError(getErrorMessage(err, "질문을 등록하지 못했습니다"));
    } finally {
      setLoading(false);
    }
  };

  // 선생님은 아래 입력창(text)으로, 학생은 질문 밑 답글창(replyText)으로 작성
  const handleReply = async (e: React.FormEvent, questionId: number) => {
    e.preventDefault();
    const content = (isTeacher ? text : replyText).trim();
    if (content === "" || loading) return;

    setLoading(true);
    setError("");
    try {
      const res = await answer(questionId, content);
      onChange((prev) =>
        prev.map((q) =>
          q.questionId === questionId ? { ...q, answers: [...q.answers, res.data] } : q
        )
      );
      setReplyText("");
      setText("");
      // 선생님은 다음으로 답변 안 된 질문을 바로 선택, 학생은 답글창 닫기
      setReplyTo(
        isTeacher
          ? (questions.find((q) => q.questionId !== questionId && q.answers.length === 0)?.questionId ?? null)
          : null
      );
    } catch (err) {
      setError(getErrorMessage(err, isTeacher ? "답변을 등록하지 못했습니다" : "답글을 등록하지 못했습니다"));
    } finally {
      setLoading(false);
    }
  };

  const replyTarget = questions.find((q) => q.questionId === replyTo) ?? null;

  const toggleReply = (questionId: number) => {
    setReplyTo(replyTo === questionId ? null : questionId);
    setReplyText("");
  };

  return (
    <section className="card qna-card">
      <h2 className="card-title qna-title">Q&amp;A</h2>
      {moreTo && (
        <Link to={moreTo} state={{ fromRoom: true }} className="qna-more">
          전체 보기 ›
        </Link>
      )}

      {questions.length === 0 ? (
        <div className="empty-state">
          <svg width="80" height="76" viewBox="0 0 80 76" fill="none" aria-hidden="true">
            <path d="M4 6a4 4 0 014-4h44a4 4 0 014 4v32a4 4 0 01-4 4H22L8 54V42H8a4 4 0 01-4-4V6z" stroke="#C4C4C4" strokeWidth="3.5" strokeLinejoin="round" />
            <path d="M56 22h12a4 4 0 014 4v32a4 4 0 01-4 4v10L60 62H34a4 4 0 01-4-4v-6" stroke="#C4C4C4" strokeWidth="3.5" strokeLinejoin="round" />
          </svg>
          <p>아직 등록된 질문이 없어요</p>
        </div>
      ) : (
        <ul className="qna-list">
          {questions.map((q) => (
            <li
              key={q.questionId}
              className={`qna-thread ${isTeacher && replyTo === q.questionId ? "answering" : ""}`}
            >
              {[q, ...q.answers].map((item, i, items) => (
                <div key={"answerId" in item ? `a${item.answerId}` : `q${q.questionId}`} className="qna-item">
                  <div>
                    <p className="qna-content">{item.content}</p>
                    <p className="qna-meta">
                      {/* 비밀글은 질문 줄에만 표시 (작성자와 선생님에게만 보이는 글) */}
                      {i === 0 && q.secret && <span className="qna-secret">🔒 비밀글 · </span>}
                      {item.authorName} · {timeAgo(item.createdAt)}
                      {/* 학생: 내가 쓴 질문만 삭제 (답변 / 답글 줄에는 없음) */}
                      {!isTeacher && i === 0 && q.mine && (
                        <>
                          {" · "}
                          <button type="button" className="qna-delete" onClick={() => setDeleting(q)}>
                            삭제
                          </button>
                        </>
                      )}
                    </p>
                  </div>
                  {/* 화살표는 질문/답변 묶음의 마지막 줄에만 */}
                  {i === items.length - 1 && (
                    <button
                      type="button"
                      className="qna-reply"
                      onClick={() => toggleReply(q.questionId)}
                      aria-label={isTeacher ? "이 질문에 답변하기" : "답글 달기"}
                      aria-pressed={replyTo === q.questionId}
                    >
                      <ReplyIcon />
                    </button>
                  )}
                </div>
              ))}

              {!isTeacher && replyTo === q.questionId && (
                <form className="qna-form reply" onSubmit={(e) => handleReply(e, q.questionId)}>
                  <input
                    type="text"
                    placeholder="답글을 입력하세요"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    autoFocus
                  />
                  <button type="submit" disabled={loading}>
                    등록
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {error && <p className="inline-error">{error}</p>}

      {deleting && (
        <QuestionDeleteModal
          roomId={roomId}
          question={deleting}
          onDeleted={(questionId) => {
            onChange((prev) => prev.filter((q) => q.questionId !== questionId));
            if (replyTo === questionId) setReplyTo(null);
          }}
          onClose={() => setDeleting(null)}
        />
      )}

      {isTeacher && replyTarget && (
        <p className="qna-target">
          <strong>“{replyTarget.content}”</strong>에 답변
        </p>
      )}

      <form
        className="qna-form"
        onSubmit={(e) =>
          isTeacher ? (replyTo !== null ? handleReply(e, replyTo) : e.preventDefault()) : handleAsk(e)
        }
      >
        <input
          type="text"
          placeholder={
            !isTeacher
              ? "질문을 입력하세요"
              : replyTarget
                ? "답변을 입력하세요"
                : "답변할 질문의 ↵ 버튼을 눌러주세요"
          }
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={isTeacher && !replyTarget}
        />
        <button type="submit" disabled={loading || (isTeacher && !replyTarget)}>
          등록
        </button>
      </form>
    </section>
  );
}

export default QnA;
