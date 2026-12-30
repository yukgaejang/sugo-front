import { useState } from "react";
import { submitAssessment, type Assessment, type SubmittedFile } from "../../api/room";
import { formatDateTime } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";
import { useModal } from "../../hooks/useModal";

type Props = {
  target: Assessment;
  link: string;
  files: File[];
  keptFiles: SubmittedFile[]; // 제출 취소 뒤 서버에 남아 있던 파일 중 그대로 낼 것
  paper?: boolean; // 수기 제출 (링크·파일 없이 "제출했어요")
  onDone: () => void; // 제출 성공
  onClose: () => void;
};

function SubmitConfirmModal({ target, link, files, keptFiles, paper = false, onDone, onClose }: Props) {
  const fileNames = [...keptFiles.map((f) => f.name), ...files.map((f) => f.name)];
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  // ESC / 바깥 클릭으로 닫기 (제출 중에는 막음)
  const { handleOverlayClick } = useModal(onClose, !loading);

  const handleConfirm = async () => {
    if (loading) return;
    setLoading(true);
    setError("");
    setProgress(null);

    try {
      await submitAssessment(
        target.assessmentId,
        {
          link: link || undefined,
          files,
          keepFileIds: keptFiles.flatMap((f) => (f.fileId === undefined ? [] : [f.fileId])),
          paper,
        },
        (done, total) => setProgress({ done, total })
      );
      setDone(true);
      onDone();
    } catch (e) {
      setError(getErrorMessage(e, "제출에 실패했습니다"));
    } finally {
      setLoading(false);
      setProgress(null);
    }
  };

  // 파일이 여러 개면 몇 번째를 올리는 중인지 보여줌 (큰 파일은 오래 걸려서 멈춘 것처럼 보이지 않게)
  const loadingText =
    progress && progress.total > 1 && progress.done < progress.total
      ? `파일 올리는 중 (${progress.done + 1}/${progress.total})`
      : "제출 중...";

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal submit-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="submit-title"
        onClick={(e) => e.stopPropagation()}
      >
        {done ? (
          <>
            <div className="submit-done-icon" aria-hidden="true">
              <svg width="28" height="22" viewBox="0 0 28 22" fill="none">
                <path d="M3 11l8 8L25 3" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h2 id="submit-title" className="modal-title">제출 완료</h2>
            <p className="submit-modal-text">
              <strong>{target.title}</strong> 제출이 완료되었어요.
            </p>
            <button type="button" className="join-button" onClick={onClose}>
              확인
            </button>
          </>
        ) : (
          <>
            <h2 id="submit-title" className="modal-title">제출하시겠어요?</h2>

            <dl className="submit-summary">
              <dt>수행평가</dt>
              <dd>{target.title}</dd>

              <dt>마감</dt>
              <dd>{formatDateTime(target.dueAt)}</dd>

              {paper && (
                <>
                  <dt>제출 방식</dt>
                  <dd>수기 (종이로 직접 냄)</dd>
                </>
              )}
              {link && (
                <>
                  <dt>링크</dt>
                  <dd className="ellipsis">{link}</dd>
                </>
              )}
              {fileNames.length > 0 && (
                <>
                  <dt>파일 {fileNames.length}개</dt>
                  <dd>
                    {fileNames.map((name, i) => (
                      <span key={`${name}-${i}`} className="submit-summary-file">
                        {name}
                      </span>
                    ))}
                  </dd>
                </>
              )}
            </dl>

            {target.submitted && (
              <p className="submit-modal-warning">이미 제출한 수행평가예요. 다시 제출하면 새 제출물로 바뀌고, 점수는 선생님이 다시 채점해요.</p>
            )}
            {error && <p className="submit-modal-error">{error}</p>}

            <div className="modal-actions">
              <button type="button" className="cancel-button" onClick={onClose} disabled={loading}>
                취소
              </button>
              <button type="button" className="join-button" onClick={handleConfirm} disabled={loading}>
                {loading ? loadingText : paper ? "제출했어요" : "제출하기"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default SubmitConfirmModal;
