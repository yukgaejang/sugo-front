import { useRef, useState } from "react";
import { askAi, checkAiQuota, markAiDayUsedUp, recordAiUse } from "../../api/ai";
import { ApiError } from "../../api/client";
import { createQuestion, type Question } from "../../api/room";
import { getUser } from "../../utils/auth";
import { getErrorMessage } from "../../utils/error";
import AiPanel, { SparkleIcon, type AiState } from "./AiPanel";

const MAX_LENGTH = 1000; // 서버 Q&A 글자 수 제한

type Props = {
  roomId: number;
  onAsked: (question: Question) => void; // 질문 등록 성공 → 왼쪽 목록에 추가
};

// 오른쪽: 새 질문 입력 + "AI에게 물어보기"(로딩 12~17초) + "질문 등록"
function AskCard({ roomId, onAsked }: Props) {
  const [text, setText] = useState("");
  const [ai, setAi] = useState<AiState>({ kind: "idle" });
  const [posting, setPosting] = useState(false);
  const [postMessage, setPostMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // 가장 최근 AI 요청 번호 (닫거나 다시 물으면 이전 응답은 무시)
  const requestRef = useRef(0);

  const content = text.trim();
  const aiLoading = ai.kind === "loading";

  const ask = async (question: string) => {
    const user = getUser();
    if (!question || aiLoading || !user) return;

    // 횟수 제한은 기다리기 전에 먼저 확인 (12초 넘게 기다렸다가 실패하지 않게)
    const quota = checkAiQuota(user.userId);
    if (quota.state === "day") return setAi({ kind: "limit", scope: "day" });
    if (quota.state === "minute") return setAi({ kind: "limit", scope: "minute", retryAt: quota.retryAt });

    const id = ++requestRef.current;
    recordAiUse(user.userId);
    setAi({ kind: "loading", question, startedAt: Date.now() });

    try {
      const res = await askAi(roomId, question);
      if (requestRef.current !== id) return;
      setAi({ kind: "answer", question, answer: res.data });
    } catch (e) {
      if (requestRef.current !== id) return;
      if (e instanceof ApiError && e.status === 429) {
        // 서버 기준으로 횟수 초과 (다른 기기에서 쓴 횟수 포함) - 문구로 하루 / 1분 구분
        if (/하루|오늘|일일|내일/.test(e.message)) {
          markAiDayUsedUp(user.userId);
          setAi({ kind: "limit", scope: "day" });
        } else {
          setAi({ kind: "limit", scope: "minute", retryAt: Date.now() + 60_000 });
        }
        return;
      }
      setAi({ kind: "error", message: getErrorMessage(e, "잠시 뒤에 다시 시도해 주세요") });
    }
  };

  const closeAi = () => {
    requestRef.current++;
    setAi({ kind: "idle" });
  };

  const register = async () => {
    if (!content || posting) return;
    setPosting(true);
    setPostMessage(null);
    try {
      const res = await createQuestion(roomId, content);
      onAsked(res.data);
      setText("");
      setPostMessage({ ok: true, text: "질문을 등록했어요. 선생님이 답변하면 왼쪽 목록에서 볼 수 있어요" });
    } catch (e) {
      setPostMessage({ ok: false, text: getErrorMessage(e, "질문을 등록하지 못했어요") });
    } finally {
      setPosting(false);
    }
  };

  return (
    <section className="card qna-ask-card" aria-labelledby="qna-ask-title">
      <h2 id="qna-ask-title" className="qna-card-title">
        새 질문
      </h2>

      <textarea
        className="qna-ask-input"
        placeholder="무엇이 궁금한가요?"
        value={text}
        maxLength={MAX_LENGTH}
        onChange={(e) => {
          setText(e.target.value);
          setPostMessage(null);
        }}
        aria-label="질문 내용"
      />

      <div className="qna-ask-body">
        {ai.kind !== "idle" && <AiPanel state={ai} onClose={closeAi} onRetry={() => ask(content)} />}
        {postMessage && (
          <p className={postMessage.ok ? "qna-ask-done" : "inline-error"} role="status">
            {postMessage.text}
          </p>
        )}
      </div>

      <div className="qna-ask-footer">
        <button
          type="button"
          className="ai-ask-button"
          onClick={() => ask(content)}
          disabled={!content || aiLoading}
          aria-busy={aiLoading}
        >
          {aiLoading ? <span className="ai-button-spinner" aria-hidden="true" /> : <SparkleIcon />}
          {aiLoading ? "답변 기다리는 중" : "AI에게 물어보기"}
        </button>
        <button type="button" className="qna-ask-submit" onClick={register} disabled={!content || posting}>
          {posting ? "등록 중..." : "질문 등록"}
        </button>
      </div>
    </section>
  );
}

export default AskCard;
