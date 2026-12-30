import { deleteRoom, type TeacherRoom } from "../../api/teacher";
import DeleteConfirmModal from "../../components/common/DeleteConfirmModal";

type Props = {
  room: TeacherRoom;
  assessmentCount: number;
  onDeleted: () => void; // 삭제 성공 → 선생님 메인으로
  onClose: () => void;
};

// 방 삭제 확인 팝업 (되돌릴 수 없으므로 한 번 더 확인, 질문 삭제 팝업과 같은 모양)
function DeleteRoomModal({ room, assessmentCount, onDeleted, onClose }: Props) {
  return (
    <DeleteConfirmModal
      title="방을 삭제할까요?"
      onConfirm={async () => {
        await deleteRoom(room.roomId);
        onDeleted();
      }}
      errorMessage="방을 삭제하지 못했습니다"
      onClose={onClose}
    >
      <p className="delete-confirm-target">{room.title}</p>
      <p>
        학생 {room.studentCount ?? "-"}명 · 수행평가 {assessmentCount}개
      </p>
      <p>수행평가, 제출물, 점수, Q&amp;A가 모두 함께 사라지며, 학생들의 화면에서도 사라져 되돌릴 수 없어요.</p>
    </DeleteConfirmModal>
  );
}

export default DeleteRoomModal;
