import type { Todo } from "../../api/student";
import DeleteConfirmModal from "../../components/common/DeleteConfirmModal";

type Props = {
  todo: Todo;
  onConfirm: () => Promise<void>; // "삭제하기" → 삭제 요청 (실패하면 팝업 안에 문구, 성공하면 닫힘)
  onClose: () => void; // "취소" / ESC / 바깥 클릭
};

// 할 일 삭제 확인 팝업 (질문 삭제 팝업과 같은 모양)
function TodoDeleteModal({ todo, onConfirm, onClose }: Props) {
  return (
    <DeleteConfirmModal
      title="할 일을 삭제할까요?"
      onConfirm={onConfirm}
      errorMessage="할 일을 삭제하지 못했습니다"
      onClose={onClose}
    >
      <p className="delete-confirm-target">{todo.content}</p>
      <p>삭제하면 되돌릴 수 없어요.</p>
    </DeleteConfirmModal>
  );
}

export default TodoDeleteModal;
