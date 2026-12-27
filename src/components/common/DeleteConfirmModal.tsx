import { useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useModal } from "../../hooks/useModal";
import { getErrorMessage } from "../../utils/error";
import "./deleteConfirmModal.css";

type Props = {
  title: string; // "질문을 삭제할까요?"
  children: ReactNode; // 회색 안내 (여러 줄이면 <p>를 여러 개, 지우는 대상 이름은 .delete-confirm-target)
  // "삭제하기"를 누르면 부름 - 실패(throw)하면 팝업에 문구를 보여주고 그대로 둠, 성공하면 닫음
  onConfirm: () => Promise<unknown> | void;
  errorMessage?: string; // 실패 문구 (서버 메시지가 없을 때)
  confirmLabel?: string; // 확인 버튼 글씨 (기본 "삭제하기", 예: 디스코드 "연결 해제")
  loadingLabel?: string; // 요청 중 글씨 (기본 "삭제 중...")
  onClose: () => void; // "취소" / ESC / 바깥 클릭
};

// 삭제 전에 한 번 더 묻는 팝업 (질문 / 답변 / 할 일 / 수행평가 / 방 삭제 공용, 모양을 모두 같게)
function DeleteConfirmModal({
  title,
  children,
  onConfirm,
  errorMessage = "삭제하지 못했어요",
  confirmLabel = "삭제하기",
  loadingLabel = "삭제 중...",
  onClose,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const id = useId();

  // ESC / 바깥 클릭으로 닫기 (삭제 요청 중에는 막음)
  const { handleOverlayClick } = useModal(onClose, !loading);

  const handleConfirm = async () => {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(getErrorMessage(e, errorMessage));
      setLoading(false);
    }
  };

  // body에 바로 그림: 부모에 transform이 있으면(선생님 메인의 넘기는 카드) position: fixed가 화면 기준이 아니게 돼서
  return createPortal(
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal delete-confirm-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-desc`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={`${id}-title`} className="delete-confirm-title">
          {title}
        </h2>
        <div id={`${id}-desc`} className="delete-confirm-desc">
          {children}
        </div>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}

        <div className="delete-confirm-actions">
          {/* 잘못 눌러도 지워지지 않게 처음엔 "취소"에 포커스 */}
          <button type="button" className="delete-confirm-cancel" onClick={onClose} disabled={loading} autoFocus>
            취소
          </button>
          <button type="button" className="delete-confirm-confirm" onClick={handleConfirm} disabled={loading}>
            {loading ? loadingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default DeleteConfirmModal;
