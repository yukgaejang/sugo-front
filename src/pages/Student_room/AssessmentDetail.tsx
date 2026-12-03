import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Assessment } from "../../api/room";
import Markdown from "../../components/common/LazyMarkdown";
import AssessmentHead from "./AssessmentHead";

type Props = {
  target: Assessment;
  onClose: () => void;
  children: ReactNode; // 제출하기 카드
};

// "더보기"로 여는 전체 화면 상세: 수행평가 전체 설명 + 제출하기 (길면 이 화면 안에서 스크롤)
function AssessmentDetail({ target, onClose, children }: Props) {
  // ESC로 닫기 (제출 / 취소 확인 팝업이 위에 떠 있을 때는 그 팝업만 닫히게) + 뒤 페이지 스크롤 막기
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".modal-overlay")) onClose();
    };
    window.addEventListener("keydown", handleKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  // 학생 방 한 화면 맞춤 규칙(.fit-screen)이 섞이지 않게 body에 바로 붙임
  return createPortal(
    <div className="student-room assessment-detail" role="dialog" aria-modal="true" aria-labelledby="assessment-detail-title">
      <div className="assessment-detail-inner">
        <button type="button" className="detail-back" onClick={onClose}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          돌아가기
        </button>

        <section className="card detail-card">
          <AssessmentHead assessment={target} titleId="assessment-detail-title" />
          <div className="assessment-desc detail-desc">
            <Markdown>{target.description}</Markdown>
          </div>
        </section>

        {children}
      </div>
    </div>,
    document.body
  );
}

export default AssessmentDetail;
