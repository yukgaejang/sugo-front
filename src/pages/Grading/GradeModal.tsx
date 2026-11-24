import { useState } from "react";
import { gradeSubmission, type Submission } from "../../api/teacher";
import { useModal } from "../../hooks/useModal";
import { formatFullDateTime } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";

type Props = {
  submission: Submission;
  hasNext: boolean; // 채점 안 된 다른 제출물이 있으면 "저장하고 다음" 표시
  onSaved: (saved: Submission, goNext: boolean) => void;
  onClose: () => void;
};

function GradeModal({ submission, hasNext, onSaved, onClose }: Props) {
  const [score, setScore] = useState(submission.score === null ? "" : String(submission.score));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const { handleOverlayClick } = useModal(onClose, !saving);

  const value = Number(score);
  const valid = score !== "" && Number.isInteger(value) && value >= 0 && value <= 100;

  const save = async (goNext: boolean) => {
    if (!valid || saving) return;

    setSaving(true);
    setError("");
    try {
      const res = await gradeSubmission(submission.submissionId, value);
      onSaved(res.data, goNext);
    } catch (err) {
      setError(getErrorMessage(err, "점수를 저장하지 못했습니다"));
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="grade-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-back"
          onClick={onClose}
          disabled={saving}
          aria-label="닫기"
        >
          <svg width="10" height="16" viewBox="0 0 10 16" fill="none">
            <path d="M8 2L2 8l6 6" stroke="#000000" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <h2 id="grade-title" className="modal-title">{submission.studentName} 채점</h2>

        <dl className="submit-summary">
          <dt>제출물</dt>
          <dd className="ellipsis">
            {submission.link ? (
              <a href={submission.link} target="_blank" rel="noopener noreferrer">
                {submission.link}
              </a>
            ) : submission.fileUrl ? (
              <a href={submission.fileUrl} target="_blank" rel="noopener noreferrer">
                {submission.fileName}
              </a>
            ) : (
              submission.fileName
            )}
          </dd>

          <dt>제출일시</dt>
          <dd>{formatFullDateTime(submission.submittedAt)}</dd>
        </dl>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(false);
          }}
          noValidate
        >
          <label htmlFor="score" className="modal-label">점수</label>
          <div className="score-input-wrap">
            <input
              id="score"
              className="code-input score-input"
              type="text"
              inputMode="numeric"
              placeholder="0 ~ 100"
              autoFocus
              autoComplete="off"
              value={score}
              onChange={(e) => setScore(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
              disabled={saving}
            />
            <span>점</span>
          </div>

          <p className="code-message error">
            {error || (score !== "" && !valid ? "0~100 사이로 입력하세요" : "")}
          </p>

          <div className="modal-actions grade-actions">
            <button type="submit" className="join-button" disabled={!valid || saving}>
              {saving ? "저장 중..." : "저장"}
            </button>
            {hasNext && (
              <button
                type="button"
                className="cancel-button next-button"
                onClick={() => save(true)}
                disabled={!valid || saving}
              >
                저장하고 다음
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default GradeModal;
