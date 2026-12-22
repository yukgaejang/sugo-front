import { useState } from "react";
import { useModal } from "../../hooks/useModal";
import { getErrorMessage } from "../../utils/error";
import "./questionDeleteModal.css";

type Props = {
  target?: "질문" | "답변";
  hasAnswers?: boolean; // 달린 답변도 같이 지워진다고 알려줌
  remove: () => Promise<unknown>; // 실제 삭제 요청
  onDeleted: () => void; // 삭제 성공 → 목록에서 빼기
  onClose: () => void; // "취소" / ESC / 바깥 클릭
};

// 질문 / 답변 삭제 전에 한 번 더 묻는 팝업 (방 Q&A 카드 / Q&A 페이지 공용, 모양은 할 일 삭제 팝업과 같음)
function QuestionDeleteModal({ target = "질문", hasAnswers = false, remove, onDeleted, onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ESC / 바깥 클릭으로 닫기 (삭제 요청 중에는 막음)
  const { handleOverlayClick } = useModal(onClose, !loading);

  const handleConfirm = async () => {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      await remove();
      onDeleted();
      onClose();
    } catch (e) {
      setError(getErrorMessage(e, `${target}을 삭제하지 못했어요`));
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal question-delete-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="question-delete-title"
        aria-describedby="question-delete-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="question-delete-title" className="question-delete-title">
          {target}을 삭제할까요?
        </h2>
        <p id="question-delete-desc" className="question-delete-desc">
          {hasAnswers ? "달린 답변도 함께 사라지며 되돌릴 수 없어요." : "삭제하면 되돌릴 수 없어요."}
        </p>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}

        <div className="question-delete-actions">
          {/* 잘못 눌러도 지워지지 않게 처음엔 "취소"에 포커스 */}
          <button type="button" className="question-delete-cancel" onClick={onClose} disabled={loading} autoFocus>
            취소
          </button>
          <button type="button" className="question-delete-confirm" onClick={handleConfirm} disabled={loading}>
            {loading ? "삭제 중..." : "삭제하기"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default QuestionDeleteModal;
