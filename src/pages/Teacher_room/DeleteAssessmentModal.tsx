import { deleteAssessment, type TeacherAssessment } from "../../api/teacher";
import DeleteConfirmModal from "../../components/common/DeleteConfirmModal";
import { formatDateTime } from "../../utils/date";

type Props = {
  assessment: TeacherAssessment;
  onDeleted: (assessmentId: number) => void; // 삭제 성공 → 목록에서 빼기
  onClose: () => void;
};

// 수행평가 삭제 확인 팝업 (되돌릴 수 없으므로 한 번 더 확인, 질문 삭제 팝업과 같은 모양)
function DeleteAssessmentModal({ assessment, onDeleted, onClose }: Props) {
  return (
    <DeleteConfirmModal
      title="수행평가를 삭제할까요?"
      onConfirm={async () => {
        await deleteAssessment(assessment.assessmentId);
        onDeleted(assessment.assessmentId);
      }}
      errorMessage="수행평가를 삭제하지 못했습니다"
      onClose={onClose}
    >
      <p className="delete-confirm-target">{assessment.title}</p>
      <p>
        {formatDateTime(assessment.dueAt)} 마감 · 제출 {assessment.submittedCount}명
      </p>
      <p>제출물과 점수도 함께 사라지며, 학생들의 화면에서도 사라져 되돌릴 수 없어요.</p>
    </DeleteConfirmModal>
  );
}

export default DeleteAssessmentModal;
