import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  createAnswer,
  deleteAnswer,
  deleteQuestion,
  updateAnswer,
  updateQuestion,
  type Answer,
  type Question,
} from "../../api/room";
import { answerRoomQuestion, deleteRoomAnswer, deleteRoomQuestion, updateRoomAnswer } from "../../api/teacher";
import QuestionDeleteModal from "../../components/common/QuestionDeleteModal";
import { timeAgo } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";
import { isAnswered, withAnswer } from "../../utils/qna";
import "../../components/common/qna.css";

const MAX_LENGTH = 1000; // 서버 Q&A 글자 수 제한 (AskCard와 같음)

type Props = {
  roomId: number;
  question: Question;
  // 선생님 페이지: 학생 질문 / 모든 답변 삭제, 내 답변 수정 (서버 규칙: 수정은 쓴 사람만, 삭제는 그 방 선생님도)
  teacher?: boolean;
  scrollSignal?: number; // 0이 아니면 좁은 화면에서 이 칸으로 스크롤 (바뀔 때마다 다시)
  onBack?: () => void; // "새 질문 쓰기" → 오른쪽을 질문 쓰는 칸으로 (안 넘기면 버튼 없음)
  onUpdate: (update: (prev: Question) => Question) => void; // 수정 / 답글 성공 → 왼쪽 목록에도 반영
  onDeleted: (questionId: number) => void; // 삭제 성공 → 목록에서 빼고 질문 쓰는 칸으로
};

// 수정 칸 높이를 글 길이에 맞춤 (AskCard 입력칸과 같은 방식)
const useAutoHeight = (text: string, editing: boolean) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [text, editing]);
  return ref;
};

type AnswerItemProps = {
  roomId: number;
  answer: Answer;
  teacher: boolean;
  onEdited: (content: string) => void;
  onDeleted: () => void;
};

// 답변 한 개 (내가 쓴 글은 수정 / 삭제, 선생님은 남이 쓴 답변도 삭제)
function AnswerItem({ roomId, answer, teacher, onEdited, onDeleted }: AnswerItemProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(answer.content);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const inputRef = useAutoHeight(draft, editing);

  const content = draft.trim();
  const changed = content !== "" && content !== answer.content;

  const save = async () => {
    if (!changed || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await (teacher ? updateRoomAnswer : updateAnswer)(roomId, answer.answerId, content);
      onEdited(res.data?.content ?? content);
      setEditing(false);
    } catch (e) {
      setError(getErrorMessage(e, "답변을 수정하지 못했어요"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`qna-answer ${answer.fromTeacher ? "teacher" : ""}`}>
      <p className="qna-answer-meta">
        {answer.authorName} · {timeAgo(answer.createdAt)}
        {(answer.mine || teacher) && !editing && (
          <>
            {answer.mine && (
              <>
                {" · "}
                <button
                  type="button"
                  className="qna-delete qna-edit"
                  onClick={() => {
                    setDraft(answer.content);
                    setError("");
                    setEditing(true);
                  }}
                >
                  수정
                </button>
              </>
            )}
            {" · "}
            <button type="button" className="qna-delete" onClick={() => setDeleting(true)}>
              삭제
            </button>
          </>
        )}
      </p>

      {editing ? (
        <>
          <textarea
            ref={inputRef}
            className="qna-ask-input qna-answer-input"
            value={draft}
            maxLength={MAX_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="답변 고치기"
            autoFocus
          />
          <div className="my-question-actions">
            <button type="button" className="my-question-button" onClick={() => setEditing(false)} disabled={saving}>
              취소
            </button>
            <button type="button" className="my-question-button primary" onClick={save} disabled={!changed || saving}>
              {saving ? "저장 중..." : "저장"}
            </button>
          </div>
        </>
      ) : (
        <p className="qna-answer-content">{answer.content}</p>
      )}
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}

      {deleting && (
        <QuestionDeleteModal
          target="답변"
          remove={() => (teacher ? deleteRoomAnswer : deleteAnswer)(roomId, answer.answerId)}
          onDeleted={onDeleted}
          onClose={() => setDeleting(false)}
        />
      )}
    </div>
  );
}

// 오른쪽: 왼쪽 목록에서 누른 질문 전체 보기 + 달린 답변 + 답글 달기 (수정 / 삭제는 내가 쓴 글만)
function QuestionDetailCard({
  roomId,
  question,
  teacher = false,
  scrollSignal = 1,
  onBack,
  onUpdate,
  onDeleted,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(question.content);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const replyName = teacher ? "답변" : "답글";
  const [reply, setReply] = useState("");
  const [replying, setReplying] = useState(false);
  const [replyError, setReplyError] = useState("");

  // 좁거나 낮은 화면에서는 이 칸이 목록 아래(또는 화면 밖)에 있어서, 질문을 누르면 여기로 스크롤
  const cardRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (scrollSignal !== 0 && window.matchMedia("(max-width: 960px), (max-height: 559px)").matches) {
      cardRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }, [scrollSignal]);

  // 답글을 달면 방금 단 글이 보이게 답변 칸을 맨 아래로
  const answersRef = useRef<HTMLDivElement>(null);
  const [repliedId, setRepliedId] = useState<number | null>(null);
  useEffect(() => {
    if (repliedId !== null) answersRef.current?.scrollTo({ top: answersRef.current.scrollHeight });
  }, [repliedId]);

  const answered = isAnswered(question);
  const content = draft.trim();
  const changed = content !== "" && content !== question.content;

  const inputRef = useAutoHeight(draft, editing);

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
      onUpdate((prev) => ({ ...prev, content: res.data?.content ?? content }));
      setEditing(false);
    } catch (e) {
      setError(getErrorMessage(e, "질문을 수정하지 못했어요"));
    } finally {
      setSaving(false);
    }
  };

  const submitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = reply.trim();
    if (text === "" || replying) return;
    setReplying(true);
    setReplyError("");
    try {
      const res = await (teacher ? answerRoomQuestion : createAnswer)(roomId, question.questionId, text);
      onUpdate((prev) => withAnswer(prev, res.data));
      setRepliedId(res.data.answerId);
      setReply("");
    } catch (err) {
      setReplyError(getErrorMessage(err, `${replyName}을 등록하지 못했어요`));
    } finally {
      setReplying(false);
    }
  };

  return (
    <section ref={cardRef} className="card qna-ask-card my-question-card" aria-labelledby="my-question-title">
      <div className="my-question-top">
        <h2 id="my-question-title" className="qna-card-title">
          {question.mine ? "내 질문" : "질문"}
        </h2>
        {onBack && (
          <button type="button" className="my-question-back" onClick={onBack}>
            새 질문 쓰기 ›
          </button>
        )}
      </div>

      <p className="my-question-meta">
        <span className={`qna-status ${answered ? "done" : "waiting"}`}>{answered ? "답변 완료" : "답변 대기"}</span>
        <span>
          {!question.mine && `${question.authorName} · `}
          {timeAgo(question.createdAt)}
        </span>
        {question.mine && question.anonymous && <span className="my-question-secret">비밀댓글 · 친구들에게는 익명</span>}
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

      {/* 학생: 남의 질문은 보기 / 답글만, 선생님: 학생 질문은 삭제만 (수정은 쓴 사람만) */}
      {(question.mine || teacher) && (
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
              {question.mine && (
                <button type="button" className="my-question-button" onClick={startEdit}>
                  수정
                </button>
              )}
              <button type="button" className="my-question-button danger" onClick={() => setDeleting(true)}>
                삭제
              </button>
            </>
          )}
        </div>
      )}

      {/* 달린 답변 (길면 이 안에서 스크롤) */}
      <div className="my-question-answers" ref={answersRef}>
        <h3 className="my-question-answers-title">답변 {question.answers.length}</h3>
        {question.answers.length === 0 ? (
          <p className="qna-no-answer">{teacher ? "아직 답변이 없어요. 아래에 답변을 적어 주세요." : "아직 답변이 없어요. 선생님이 답변하면 여기에 보여요."}</p>
        ) : (
          question.answers.map((a) => (
            <AnswerItem
              key={a.answerId}
              roomId={roomId}
              answer={a}
              teacher={teacher}
              onEdited={(text) =>
                onUpdate((prev) => ({
                  ...prev,
                  answers: prev.answers.map((x) => (x.answerId === a.answerId ? { ...x, content: text } : x)),
                }))
              }
              onDeleted={() =>
                onUpdate((prev) => ({ ...prev, answers: prev.answers.filter((x) => x.answerId !== a.answerId) }))
              }
            />
          ))
        )}
      </div>

      <form className="qna-form my-question-reply" onSubmit={submitReply}>
        <input
          type="text"
          placeholder={`${replyName}을 입력하세요`}
          value={reply}
          maxLength={MAX_LENGTH}
          onChange={(e) => setReply(e.target.value)}
          aria-label={`${replyName} 내용`}
        />
        <button type="submit" disabled={replying || reply.trim() === ""}>
          등록
        </button>
      </form>
      {replyError && (
        <p className="inline-error" role="alert">
          {replyError}
        </p>
      )}

      {deleting && (
        <QuestionDeleteModal
          hasAnswers={question.answers.length > 0}
          remove={() => (teacher ? deleteRoomQuestion : deleteQuestion)(roomId, question.questionId)}
          onDeleted={() => onDeleted(question.questionId)}
          onClose={() => setDeleting(false)}
        />
      )}
    </section>
  );
}

export default QuestionDetailCard;
