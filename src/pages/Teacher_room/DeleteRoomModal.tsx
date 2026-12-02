import { useState } from "react";
import { deleteRoom, type TeacherRoom } from "../../api/teacher";
import { useModal } from "../../hooks/useModal";
import { getErrorMessage } from "../../utils/error";

type Props = {
  room: TeacherRoom;
  assessmentCount: number;
  onDeleted: () => void; // 삭제 성공 → 선생님 메인으로
  onClose: () => void;
};

// 방 삭제 확인 팝업 (되돌릴 수 없으므로 한 번 더 확인)
function DeleteRoomModal({ room, assessmentCount, onDeleted, onClose }: Props) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const { handleOverlayClick } = useModal(onClose, !deleting);

  const handleDelete = async () => {
    if (deleting) return;

    setDeleting(true);
    setError("");
    try {
      await deleteRoom(room.roomId);
      onDeleted();
    } catch (err) {
      setError(getErrorMessage(err, "방을 삭제하지 못했습니다"));
      setDeleting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-desc"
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

        <h2 id="delete-title" className="modal-title">방을 삭제할까요?</h2>

        <div id="delete-desc">
          <p className="delete-room-name">{room.title}</p>
          <ul className="delete-warning">
            <li>학생 {room.studentCount ?? "-"}명 · 수행평가 {assessmentCount}개</li>
            <li>수행평가, 제출물, 점수, Q&amp;A가 모두 함께 삭제돼요.</li>
            <li>참여한 학생들의 화면에서도 사라지며 되돌릴 수 없어요.</li>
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

export default DeleteRoomModal;
