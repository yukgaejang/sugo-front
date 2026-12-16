import type { Todo } from "../../api/student";
import { useModal } from "../../hooks/useModal";

type Props = {
  todo: Todo;
  onConfirm: () => void; // "항목 삭제" → 삭제
  onClose: () => void; // "취소" / ESC / 바깥 클릭
};

// 할 일 삭제 전에 한 번 더 묻는 팝업
function TodoDeleteModal({ todo, onConfirm, onClose }: Props) {
  const { handleOverlayClick } = useModal(onClose);

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal todo-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="todo-confirm-title"
        aria-describedby="todo-confirm-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="todo-confirm-title" className="modal-title">
          이 항목을 삭제하시겠습니까?
        </h2>
        <p id="todo-confirm-desc" className="todo-confirm-text">
          {todo.content}
        </p>

        <div className="modal-actions">
          {/* 잘못 눌러도 지워지지 않게 처음엔 "취소"에 포커스 */}
          <button type="button" className="cancel-button" onClick={onClose} autoFocus>
            취소
          </button>
          <button type="button" className="todo-confirm-yes" onClick={onConfirm}>
            항목 삭제
          </button>
        </div>
      </div>
    </div>
  );
}

export default TodoDeleteModal;
