import { useState } from "react";
import { deleteQuestion, type Question } from "../../api/room";
import { useModal } from "../../hooks/useModal";
import { getErrorMessage } from "../../utils/error";
import "./questionDeleteModal.css";

type Props = {
  roomId: number;
  question: Question;
  onDeleted: (questionId: number) => void; // 삭제 성공 → 목록에서 빼기
  onClose: () => void; // "취소" / ESC / 바깥 클릭
};

// 내 질문 삭제 전에 한 번 더 묻는 팝업 (방 Q&A 카드 / Q&A 페이지 공용, 모양은 할 일 삭제 팝업과 같음)
function QuestionDeleteModal({ roomId, question, onDeleted, onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ESC / 바깥 클릭으로 닫기 (삭제 요청 중에는 막음)
  const { handleOverlayClick } = useModal(onClose, !loading);

  const handleConfirm = async () => {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      await deleteQuestion(roomId, question.questionId);
      onDeleted(question.questionId);
      onClose();
    } catch (e) {
      setError(getErrorMessage(e, "질문을 삭제하지 못했어요"));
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
        <h2 id="question-delete-title" className="modal-title">
          이 질문을 삭제할까요?
        </h2>
        <p id="question-delete-desc" className="question-delete-text">
          {question.content}
        </p>
        {question.answers.length > 0 && (
          <p className="question-delete-note">달린 답변 {question.answers.length}개도 같이 삭제돼요</p>
        )}
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}

        <div className="modal-actions">
          {/* 잘못 눌러도 지워지지 않게 처음엔 "취소"에 포커스 */}
          <button type="button" className="cancel-button" onClick={onClose} disabled={loading} autoFocus>
            취소
          </button>
          <button type="button" className="danger-button" onClick={handleConfirm} disabled={loading}>
            {loading ? "삭제 중..." : "삭제"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default QuestionDeleteModal;
