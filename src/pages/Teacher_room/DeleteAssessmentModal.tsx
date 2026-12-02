import { useState } from "react";
import { deleteAssessment, type TeacherAssessment } from "../../api/teacher";
import { useModal } from "../../hooks/useModal";
import { formatDateTime } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";

type Props = {
  assessment: TeacherAssessment;
  onDeleted: (assessmentId: number) => void; // 삭제 성공 → 목록에서 빼기
  onClose: () => void;
};

// 수행평가 삭제 확인 팝업 (되돌릴 수 없으므로 한 번 더 확인, 방 삭제 팝업과 같은 모양)
function DeleteAssessmentModal({ assessment, onDeleted, onClose }: Props) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const { handleOverlayClick } = useModal(onClose, !deleting);

  const handleDelete = async () => {
    if (deleting) return;

    setDeleting(true);
    setError("");
    try {
      await deleteAssessment(assessment.assessmentId);
      onDeleted(assessment.assessmentId);
    } catch (err) {
      setError(getErrorMessage(err, "수행평가를 삭제하지 못했습니다"));
      setDeleting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-assessment-title"
        aria-describedby="delete-assessment-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="delete-icon" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
            <path
              d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 002 2h8a2 2 0 002-2l1-12M9 7V4h6v3"
              stroke="#D23A3A"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <h2 id="delete-assessment-title" className="modal-title">수행평가를 삭제할까요?</h2>

        <div id="delete-assessment-desc">
          <p className="delete-room-name">{assessment.title}</p>
          <ul className="delete-warning">
            <li>
              {formatDateTime(assessment.dueAt)} 마감 · 제출 {assessment.submittedCount}명
            </li>
            <li>제출물과 점수가 모두 함께 삭제돼요.</li>
            <li>학생들의 화면에서도 사라지며 되돌릴 수 없어요.</li>
          </ul>
        </div>

        {error && <p className="submit-modal-error">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="cancel-button" onClick={onClose} disabled={deleting}>
            취소
          </button>
          <button type="button" className="danger-button" onClick={handleDelete} disabled={deleting}>
            {deleting ? "삭제 중..." : "삭제하기"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default DeleteAssessmentModal;
