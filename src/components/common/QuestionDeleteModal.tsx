import DeleteConfirmModal from "./DeleteConfirmModal";

type Props = {
  target?: "질문" | "답변";
  hasAnswers?: boolean; // 달린 답변도 같이 지워진다고 알려줌
  remove: () => Promise<unknown>; // 실제 삭제 요청
  onDeleted: () => void; // 삭제 성공 → 목록에서 빼기
  onClose: () => void; // "취소" / ESC / 바깥 클릭
};

// 질문 / 답변 삭제 확인 팝업 (방 Q&A 카드 / Q&A 페이지 공용)
function QuestionDeleteModal({ target = "질문", hasAnswers = false, remove, onDeleted, onClose }: Props) {
  return (
    <DeleteConfirmModal
      title={`${target}을 삭제할까요?`}
      onConfirm={async () => {
        await remove();
        onDeleted();
      }}
      errorMessage={`${target}을 삭제하지 못했어요`}
      onClose={onClose}
    >
      <p>{hasAnswers ? "달린 답변도 함께 사라지며 되돌릴 수 없어요." : "삭제하면 되돌릴 수 없어요."}</p>
    </DeleteConfirmModal>
  );
}

export default QuestionDeleteModal;
