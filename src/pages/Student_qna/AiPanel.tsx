import { useEffect, useState } from "react";
import type { AiAnswer } from "../../api/ai";
import { AI_PER_MINUTE } from "../../api/ai";
import Markdown from "../../components/common/LazyMarkdown";

// AI 답변 칸의 상태
export type AiState =
  | { kind: "idle" }
  | { kind: "loading"; question: string; startedAt: number }
  | { kind: "answer"; question: string; answer: AiAnswer }
  | { kind: "limit"; scope: "minute"; retryAt: number }
  | { kind: "limit"; scope: "day" }
  | { kind: "error"; question: string; message: string }; // question: "다시 시도"로 다시 물어볼 질문

export function SparkleIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 1.5c.4 3.3 1.9 4.9 5.2 5.4-3.3.6-4.8 2.1-5.2 5.6-.5-3.5-2-5-5.3-5.6C6 6.4 7.5 4.8 8 1.5z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// 1초마다 다시 그림 (로딩 경과 시간 / 1분 제한 남은 시간)
function useNow(active: boolean, interval = 250) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(timer);
  }, [active, interval]);
  return now;
}

/* =========================
   로딩 (응답까지 12~17초)
   - 단계 문구가 바뀌고, 막대는 15초쯤 90%까지 찬 뒤 아주 천천히 (끝을 모르니 100%는 안 채움)
   - 오래 걸리면(25초~) 안내 문구를 바꿈
========================= */

const STEPS: [number, string][] = [
  [0, "질문을 읽고 있어요"],
  [4_000, "관련 내용을 찾아보고 있어요"],
  [9_000, "답변을 정리하고 있어요"],
  [14_000, "거의 다 됐어요"],
  [25_000, "생각보다 오래 걸리고 있어요. 조금만 더 기다려 주세요"],
];

function AiLoading({ startedAt }: { startedAt: number }) {
  const now = useNow(true);
  const elapsed = Math.max(0, now - startedAt);
  const step = [...STEPS].reverse().find(([ms]) => elapsed >= ms)![1];
  const progress = Math.min(0.95, 1 - Math.exp(-elapsed / 6500));

  return (
    <>
      <p className="ai-step" role="status" aria-live="polite">
        <span className="ai-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {step}
      </p>
      <div
        className="ai-progress"
        role="progressbar"
        aria-label="AI 답변 진행"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
      >
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>
      <div className="ai-skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p className="ai-wait" aria-hidden="true">
        보통 15초 정도 걸려요 · {Math.floor(elapsed / 1000)}초
      </p>
    </>
  );
}

// 1분 제한: 다시 물어볼 수 있을 때까지 남은 시간
function MinuteLimit({ retryAt }: { retryAt: number }) {
  const now = useNow(true, 500);
  const left = Math.ceil((retryAt - now) / 1000);
  return (
    <>
      <p className="ai-error-title">잠깐만요, AI에게 너무 자주 물어봤어요</p>
      <p className="ai-error-desc">
        AI는 1분에 {AI_PER_MINUTE}번까지 물어볼 수 있어요.{" "}
        {left > 0 ? `${left}초 뒤에 다시 물어볼 수 있어요.` : "이제 다시 물어볼 수 있어요."} 질문 등록은 지금도 할 수 있어요
      </p>
    </>
  );
}

type Props = {
  state: Exclude<AiState, { kind: "idle" }>;
  onClose: () => void; // 닫기 (로딩 중이면 기다리지 않고 닫음)
  onRetry: (question: string) => void; // 실패한 그 질문으로 다시 물어봄
};

// 새 질문 아래 AI 답변 칸 (로딩 / 답변 / 횟수 초과 / 실패)
function AiPanel({ state, onClose, onRetry }: Props) {
  const loading = state.kind === "loading";

  return (
    <section className={`ai-panel ${state.kind}`} aria-label="AI 답변" aria-busy={loading}>
      <div className="ai-panel-head">
        <span className="ai-label">
          <SparkleIcon size={14} />
          AI 답변
        </span>
        <button type="button" className="ai-close" onClick={onClose}>
          {loading ? "그만 기다리기" : "닫기"}
        </button>
      </div>

      {(state.kind === "loading" || state.kind === "answer" || state.kind === "error") && (
        <p className="ai-question" title={state.question}>
          Q. {state.question}
        </p>
      )}

      {state.kind === "loading" && <AiLoading startedAt={state.startedAt} />}

      {state.kind === "answer" && (
        <>
          <div className="ai-answer">
            <Markdown math>{state.answer.answer}</Markdown>
          </div>
          {state.answer.notice && <p className="ai-notice">{state.answer.notice}</p>}
        </>
      )}

      {state.kind === "limit" &&
        (state.scope === "day" ? (
          <>
            <p className="ai-error-title">AI 사용 횟수를 다 썼어요</p>
            <p className="ai-error-desc">내일 다시 사용할 수 있어요. 질문 등록은 할 수 있어요</p>
          </>
        ) : (
          <MinuteLimit retryAt={state.retryAt} />
        ))}

      {state.kind === "error" && (
        <>
          <p className="ai-error-title">AI 답변을 받지 못했어요</p>
          <p className="ai-error-desc">
            {state.message}{" "}
            <button type="button" className="ai-retry" onClick={() => onRetry(state.question)}>
              다시 시도
            </button>
          </p>
        </>
      )}
    </section>
  );
}

export default AiPanel;
