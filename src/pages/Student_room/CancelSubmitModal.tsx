import { useState } from "react";
import { cancelSubmission, type Assessment } from "../../api/room";
import { formatDateTime } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";
import { useModal } from "../../hooks/useModal";

type Props = {
  target: Assessment;
  onDone: () => void; // 취소 성공
  onClose: () => void;
};

// 제출 취소 확인 팝업 (제출 확인 팝업과 같은 모양)
function CancelSubmitModal({ target, onDone, onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ESC / 바깥 클릭으로 닫기 (취소 요청 중에는 막음)
  const { handleOverlayClick } = useModal(onClose, !loading);

  const handleConfirm = async () => {
    if (loading) return;
    setLoading(true);
    setError("");

    try {
      await cancelSubmission(target.assessmentId);
      onDone();
      onClose();
    } catch (e) {
      setError(getErrorMessage(e, "제출을 취소하지 못했습니다"));
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal submit-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cancel-submit-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="cancel-submit-title" className="modal-title">제출을 취소할까요?</h2>

        <dl className="submit-summary">
          <dt>수행평가</dt>
          <dd>{target.title}</dd>

          <dt>마감</dt>
          <dd>{formatDateTime(target.dueAt)}</dd>
        </dl>

        <p className="submit-modal-warning">제출이 취소되고 미제출로 바뀌어요. 낸 링크와 파일은 제출하기 칸에 남아서, 마감 전까지 그대로 다시 제출할 수 있어요.</p>
        {error && <p className="submit-modal-error">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="cancel-button" onClick={onClose} disabled={loading}>
            닫기
          </button>
          <button type="button" className="join-button cancel-submit-confirm" onClick={handleConfirm} disabled={loading}>
            {loading ? "취소 중..." : "제출 취소하기"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CancelSubmitModal;
