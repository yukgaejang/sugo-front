import type { SimilarQuestion } from "../../api/ai";
import type { Question } from "../../api/room";

// 비슷한 질문 칸의 상태 (입력칸의 "완료"를 눌렀을 때)
export type SimilarState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "found"; list: SimilarQuestion[] }
  | { kind: "none" }
  | { kind: "error"; message: string };

type Props = {
  state: SimilarState;
  questions: Question[] | null; // 왼쪽 목록 (선생님 답변 미리보기를 여기서 꺼냄)
  onOpen: (questionId: number) => void; // 누르면 왼쪽 목록에서 그 질문을 펼침
};

// 카드 둘째 줄: "OOO 선생님 답변 - 내용" (답변이 없으면 안내)
const answerPreview = (item: SimilarQuestion, questions: Question[] | null) => {
  const answer = questions
    ?.find((q) => q.questionId === item.questionId)
    ?.answers.find((a) => a.fromTeacher);
  if (answer) return `${answer.authorName} 답변 - ${answer.content.replace(/\s+/g, " ")}`;
  return item.answered ? "선생님이 답변했어요" : "아직 선생님 답변이 없어요";
};

// 입력칸 아래: "비슷한 질문이 이미 있어요" + 질문 카드 (최대 3개)
function SimilarPanel({ state, questions, onOpen }: Props) {
  if (state.kind === "idle") return null;

  if (state.kind === "checking") {
    return (
      <div className="similar-panel">
        <p className="similar-label" role="status">
          <span className="ai-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          비슷한 질문이 있는지 찾고 있어요
          <span className="similar-wait">보통 10~20초 걸려요</span>
        </p>
      </div>
    );
  }

  if (state.kind === "none" || state.kind === "error") {
    return (
      <div className="similar-panel">
        <p className={`similar-label ${state.kind === "error" ? "error" : ""}`} role="status">
          {state.kind === "none" ? "비슷한 질문이 없어요. 그대로 등록해 주세요" : state.message}
        </p>
      </div>
    );
  }

  return (
    <div className="similar-panel">
      <p className="similar-label" role="status">
        비슷한 질문이 이미 있어요
      </p>
      <ul className="similar-list">
        {state.list.map((item) => (
          <li key={item.questionId}>
            <button type="button" className="similar-item" onClick={() => onOpen(item.questionId)}>
              <span className="similar-text">
                <span className="similar-title">{item.content}</span>
                <span className="similar-answer">{answerPreview(item, questions)}</span>
              </span>
              <span className="similar-tag">유사한 질문</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default SimilarPanel;
