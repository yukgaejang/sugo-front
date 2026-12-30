import { useLayoutEffect, useRef, useState } from "react";
import { askAi, checkAiQuota, findSimilarQuestions, markAiDayUsedUp, recordAiUse } from "../../api/ai";
import { ApiError } from "../../api/client";
import { ANONYMOUS_QUESTION_ENABLED, createQuestion, type Assessment, type Question } from "../../api/room";
import { getUser } from "../../utils/auth";
import { getErrorMessage } from "../../utils/error";
import AiPanel, { SparkleIcon, type AiState } from "./AiPanel";
import SimilarPanel, { type SimilarState } from "./SimilarPanel";

const MAX_LENGTH = 1000; // 서버 Q&A 글자 수 제한

type Props = {
  roomId: number;
  questions: Question[] | null; // 왼쪽 목록 (못 불러왔으면 null)
  onAsked: (question: Question) => void; // 질문 등록 성공 → 왼쪽 목록에 추가
  onShowQuestion: (questionId: number) => void; // 비슷한 질문을 누르면 오른쪽에 크게 보여줌
  assessments: Assessment[]; // AI가 참고할 수행평가 고르기 (못 불러왔으면 [] → 고르는 칸 없이 학급 전체로 물음)
  initialAssessmentId: number | null; // 방에서 보던 수행평가 (Q&A "전체 보기" 주소의 ?assessment=)
  hidden?: boolean; // 오른쪽에 다른 질문을 보는 중 → 숨기기만 (쓰던 글 / AI 답변은 그대로)
};

// 하루 제한 / 1분 제한 안내
const SIMILAR_DAY_LIMIT = "AI 사용 횟수를 다 써서 비슷한 질문을 찾을 수 없어요. 질문 등록은 할 수 있어요";
const SIMILAR_MINUTE_LIMIT = "AI를 너무 자주 썼어요. 잠시 뒤에 다시 눌러 주세요";

// 서버 429가 어떤 제한인지
//   day: 내 하루 제한 (최근 24시간 30번) / minute: 내 1분 제한 (5번) / busy: AI 서비스 전체 사용량 초과 (내 횟수와 무관)
// - 서버가 code를 나눠 주면 code로 구분 (AI_DAILY_LIMIT / AI_MINUTE_LIMIT)
// - 지금 서버는 셋 다 AI_RATE_LIMITED라 그때는 문구로 구분
//   ("오늘 AI 사용 횟수를 모두 사용했어요..." / "너무 빠르게 요청했어요. 1분 뒤에..." / "AI 사용량이 많아요...")
// - 모르는 문구면 busy로 보고 서버 문구를 그대로 보여줌 (횟수를 다 쓴 것으로 잘못 막지 않게)
const limitKind = (e: ApiError): "day" | "minute" | "busy" => {
  if (e.code === "AI_DAILY_LIMIT") return "day";
  if (e.code === "AI_MINUTE_LIMIT") return "minute";
  if (/하루|오늘|일일|내일/.test(e.message)) return "day";
  if (/1분|빠르게/.test(e.message)) return "minute";
  return "busy";
};

// 오른쪽: 새 질문 입력 + "완료"(비슷한 질문 찾기) + "AI에게 물어보기"(로딩 12~17초) + "질문 등록"
function AskCard({ roomId, questions, onAsked, onShowQuestion, assessments, initialAssessmentId, hidden = false }: Props) {
  const [text, setText] = useState("");
  // 비밀댓글: 친구들에게는 익명, 선생님에게는 실명으로 보임
  const [anonymous, setAnonymous] = useState(false);
  // AI에게 보낼 수행평가 (null = 학급 전체). 목록에 없는 id(삭제됨 / 아직 못 불러옴)면 학급 전체로 보냄
  const [scopeId, setScopeId] = useState<number | null>(initialAssessmentId);
  const scope = assessments.some((a) => a.assessmentId === scopeId) ? scopeId : null;
  const [ai, setAi] = useState<AiState>({ kind: "idle" });
  const [posting, setPosting] = useState(false);
  const [postMessage, setPostMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // 가장 최근 AI 요청 번호 (닫거나 다시 물으면 이전 응답은 무시)
  const requestRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null); // 기다리는 중인 AI 요청 (닫으면 끊음)
  const [similar, setSimilar] = useState<SimilarState>({ kind: "idle" });
  const similarRef = useRef(0);

  const content = text.trim();
  const aiLoading = ai.kind === "loading";

  // 입력칸 높이를 글 길이에 맞춤 (CSS의 min-height ~ max-height 사이, 넘치면 안에서 스크롤)
  // - 짧을 땐 작게 → 아래 AI 답변 칸이 넓게 보임 / 창 폭이 바뀌면 줄 수가 달라지니 그때도 다시 맞춤
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    if (hidden) return; // 숨겨진 동안은 높이가 0으로 재져서 건너뜀 → 다시 보일 때(hidden이 바뀔 때) 맞춤
    const fit = () => {
      el.style.height = "auto"; // 먼저 줄여야 글을 지웠을 때도 작아짐
      el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`; // + 위아래 테두리
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [text, hidden]);

  const ask = async (question: string) => {
    const user = getUser();
    if (!question || aiLoading || !user) return;

    // 횟수 제한은 기다리기 전에 먼저 확인 (12초 넘게 기다렸다가 실패하지 않게)
    const quota = checkAiQuota(user.userId);
    if (quota.state === "day") return setAi({ kind: "limit", scope: "day" });
    if (quota.state === "minute") return setAi({ kind: "limit", scope: "minute", retryAt: quota.retryAt });

    const id = ++requestRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    recordAiUse(user.userId);
    setAi({ kind: "loading", question, startedAt: Date.now() });

    try {
      const res = await askAi(roomId, question, scope, controller.signal);
      if (requestRef.current !== id) return;
      setAi({ kind: "answer", question, answer: res.data });
    } catch (e) {
      if (requestRef.current !== id) return;
      if (e instanceof ApiError && e.status === 429) {
        // 서버 기준으로 횟수 초과 (다른 기기에서 쓴 횟수 포함) - limitKind로 구분 (code 먼저, 없으면 문구)
        const kind = limitKind(e);
        if (kind === "day") {
          markAiDayUsedUp(user.userId);
          setAi({ kind: "limit", scope: "day" });
          return;
        }
        if (kind === "minute") {
          setAi({ kind: "limit", scope: "minute", retryAt: Date.now() + 60_000 });
          return;
        }
        // busy: AI 서비스 사용량 초과 → 서버 문구 + 다시 시도
      }
      setAi({ kind: "error", question, message: getErrorMessage(e, "잠시 뒤에 다시 시도해 주세요") });
    }
  };

  // "완료": 비슷한 기존 질문 찾기 (AI 사용 횟수 1회, 방에 질문이 없으면 서버도 안 셈)
  const checkSimilar = async () => {
    const user = getUser();
    if (!content || similar.kind === "checking" || !user) return;
    const id = ++similarRef.current;

    // 비교할 질문이 없으면 부르지 않음
    if (questions && questions.length === 0) return setSimilar({ kind: "none" });

    const quota = checkAiQuota(user.userId);
    if (quota.state !== "ok") {
      return setSimilar({
        kind: "error",
        message:
          quota.state === "day"
            ? SIMILAR_DAY_LIMIT
            : SIMILAR_MINUTE_LIMIT,
      });
    }

    recordAiUse(user.userId);
    setSimilar({ kind: "checking" });
    try {
      const res = await findSimilarQuestions(roomId, content);
      if (similarRef.current !== id) return;
      setSimilar(res.data.length > 0 ? { kind: "found", list: res.data } : { kind: "none" });
    } catch (e) {
      if (similarRef.current !== id) return;
      if (e instanceof ApiError && e.status === 429) {
        const kind = limitKind(e);
        if (kind === "day") markAiDayUsedUp(user.userId);
        // busy는 아래에서 서버 문구 그대로
        if (kind !== "busy") {
          return setSimilar({
            kind: "error",
            message: kind === "day" ? SIMILAR_DAY_LIMIT : SIMILAR_MINUTE_LIMIT,
          });
        }
      }
      setSimilar({ kind: "error", message: getErrorMessage(e, "비슷한 질문을 찾지 못했어요. 질문 등록은 할 수 있어요") });
    }
  };

  // 글을 고치거나 등록하면 이전 결과는 지움 (늦게 온 응답도 무시)
  const clearSimilar = () => {
    similarRef.current++;
    setSimilar({ kind: "idle" });
  };

  const closeAi = () => {
    requestRef.current++;
    abortRef.current?.abort(); // 기다리던 요청도 끊음 (늦게 온 응답은 어차피 무시)
    abortRef.current = null;
    setAi({ kind: "idle" });
  };

  const register = async () => {
    if (!content || posting) return;
    setPosting(true);
    setPostMessage(null);
    try {
      const res = await createQuestion(roomId, content, ANONYMOUS_QUESTION_ENABLED && anonymous);
      onAsked(res.data);
      setText("");
      clearSimilar();
      if (anonymous && !res.data.anonymous) {
        // 서버가 아직 비밀댓글을 모르면 실명으로 등록됨 → 숨기지 않고 바로 알려줌 (왼쪽에서 눌러 삭제 가능)
        setPostMessage({
          ok: false,
          text: "아직 비밀댓글을 쓸 수 없어서 실명으로 등록됐어요. 원하면 왼쪽 목록에서 내 질문을 눌러 삭제할 수 있어요",
        });
      } else {
        setPostMessage({
          ok: true,
          text: anonymous
            ? "비밀댓글로 등록했어요. 친구들에게는 익명, 선생님에게는 이름이 보여요"
            : "질문을 등록했어요. 선생님이 답변하면 왼쪽 목록에서 볼 수 있어요",
        });
      }
      setAnonymous(false);
    } catch (e) {
      setPostMessage({ ok: false, text: getErrorMessage(e, "질문을 등록하지 못했어요") });
    } finally {
      setPosting(false);
    }
  };

  return (
    <section className={`card qna-ask-card ${hidden ? "is-hidden" : ""}`} aria-labelledby="qna-ask-title">
      <h2 id="qna-ask-title" className="qna-card-title">
        새 질문
      </h2>

      <div className="qna-ask-field">
        <textarea
          ref={inputRef}
          className="qna-ask-input"
          placeholder="무엇이 궁금한가요?"
          value={text}
          maxLength={MAX_LENGTH}
          onChange={(e) => {
            setText(e.target.value);
            setPostMessage(null);
            if (similar.kind !== "idle") clearSimilar();
          }}
          aria-label="질문 내용"
        />
        {/* 입력칸 오른쪽 아래: 비밀댓글 토글 + "완료" */}
        <div className="qna-ask-tools">
          {/* 실제 서버는 백엔드가 비밀댓글을 지원한 뒤에만 보임 (ANONYMOUS_QUESTION_ENABLED) */}
          {ANONYMOUS_QUESTION_ENABLED && (
            <>
              <label className="secret-toggle" title="켜면 친구들에게는 익명, 선생님에게는 이름이 보여요">
                <input
                  type="checkbox"
                  role="switch"
                  checked={anonymous}
                  onChange={(e) => setAnonymous(e.target.checked)}
                  aria-describedby="secret-toggle-desc"
                />
                <span className="secret-switch" aria-hidden="true" />
                비밀댓글
              </label>
              <span id="secret-toggle-desc" className="sr-only">
                켜면 친구들에게는 익명, 선생님에게는 이름이 보여요
              </span>
            </>
          )}
          <button
            type="button"
            className="similar-check"
            onClick={checkSimilar}
            disabled={!content || similar.kind === "checking"}
            aria-label="다 썼어요. 비슷한 질문 찾기"
          >
            완료
          </button>
        </div>
      </div>
      {anonymous && <p className="secret-hint">친구들에게는 "익명"으로, 선생님에게는 내 이름으로 보여요</p>}

      <div className="qna-ask-body">
        <SimilarPanel state={similar} questions={questions} onOpen={onShowQuestion} />
        {ai.kind !== "idle" && <AiPanel state={ai} onClose={closeAi} onRetry={ask} />}
        {postMessage && (
          <p className={postMessage.ok ? "qna-ask-done" : "inline-error"} role="status">
            {postMessage.text}
          </p>
        )}
      </div>

      {/* AI가 어떤 수행평가를 보고 답할지 (마감일 / 설명 등) - 질문 등록에는 쓰지 않음 */}
      {assessments.length > 0 && (
        <label className="ai-scope">
          <span>AI가 참고할 수행평가</span>
          <select
            value={scope ?? ""}
            onChange={(e) => setScopeId(e.target.value === "" ? null : Number(e.target.value))}
            disabled={aiLoading}
          >
            <option value="">학급 전체</option>
            {assessments.map((a) => (
              <option key={a.assessmentId} value={a.assessmentId}>
                {a.title}
              </option>
            ))}
          </select>
        </label>
      )}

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
