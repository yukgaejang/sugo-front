import { useState } from "react";
import { rejectSubmission, type Submission } from "../../api/teacher";
import { useModal } from "../../hooks/useModal";
import { formatFullDateTime } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";
import SubmissionItems from "./SubmissionItems";

/* =========================
   기각 팝업: 사유를 적어서 학생에게 돌려보냄
   - 학생 과제는 임시 저장으로 돌아가고, 사유가 학생 알림(디스코드 포함)으로 감
   - 마감이 지났어도 기각 후 24시간 안에는 다시 낼 수 있음
========================= */

const MAX_REASON = 500; // 서버 제한

type Props = {
  submission: Submission;
  onRejected: (submissionId: number) => void;
  onClose: () => void;
};

function RejectModal({ submission, onRejected, onClose }: Props) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const { handleOverlayClick } = useModal(onClose, !saving);

  const valid = reason.trim() !== "";

  const submit = async () => {
    if (!valid || saving) return;

    setSaving(true);
    setError("");
    try {
      await rejectSubmission(submission.submissionId, reason.trim());
      onRejected(submission.submissionId);
    } catch (err) {
      setError(getErrorMessage(err, "기각하지 못했습니다"));
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reject-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal-back" onClick={onClose} disabled={saving} aria-label="닫기">
          <svg width="10" height="16" viewBox="0 0 10 16" fill="none">
            <path d="M8 2L2 8l6 6" stroke="#000000" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <h2 id="reject-title" className="modal-title">{submission.studentName} 과제 기각</h2>

        <dl className="submit-summary">
          <dt>제출물</dt>
          <dd className="ellipsis">
            <SubmissionItems submission={submission} />
          </dd>

          <dt>제출일시</dt>
          <dd>{formatFullDateTime(submission.submittedAt)}</dd>
        </dl>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          noValidate
        >
          <label htmlFor="reject-reason" className="modal-label">
            기각 사유
          </label>
          <textarea
            id="reject-reason"
            className="reject-reason"
            placeholder="예: 링크 권한이 없어 열리지 않아요. 공유 설정을 바꿔서 다시 내 주세요."
            maxLength={MAX_REASON}
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={saving}
          />
          <p className="reject-count">
            {reason.length} / {MAX_REASON}
          </p>

          <p className="reject-note">학생에게 사유가 알림으로 가고, 기각 후 24시간 안에는 마감이 지나도 다시 낼 수 있어요.</p>

          <p className="code-message error">{error}</p>

          <div className="modal-actions grade-actions">
            <button type="submit" className="join-button reject-submit" disabled={!valid || saving}>
              {saving ? "보내는 중..." : "기각하기"}
            </button>
            <button type="button" className="cancel-button next-button" onClick={onClose} disabled={saving}>
              취소
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default RejectModal;
