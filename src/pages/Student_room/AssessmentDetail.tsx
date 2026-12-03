import { useEffect, type ReactNode } from "react";
import type { Assessment } from "../../api/room";
import Markdown from "../../components/common/LazyMarkdown";
import AssessmentHead from "./AssessmentHead";

type Props = {
  target: Assessment;
  roomTitle: string; // 제목 아래 "> 방 이름" (누르면 방으로 돌아감)
  onClose: () => void;
  children: ReactNode; // 제출하기 카드
};

// "더보기"로 여는 수행평가 전체 페이지
// 위: 수행평가 제목 + "> 방 이름" / 왼쪽: 전체 설명(길면 카드 안에서 스크롤) / 오른쪽: 제출하기
function AssessmentDetail({ target, roomTitle, onClose, children }: Props) {
  // ESC로 방으로 돌아감 (제출 / 취소 확인 팝업이 떠 있을 때는 그 팝업만 닫히게)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".modal-overlay")) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  // 방 화면에서 스크롤해 둔 위치와 상관없이 맨 위부터
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <main className="room-page student-room fit-screen assessment-detail">
      <div className="room-title">
        <h1>{target.title}</h1>
        <p>
          <button type="button" className="detail-back" onClick={onClose}>
            &gt; {roomTitle}
          </button>
        </p>
      </div>

      <div className="room-layout detail-layout">
        <section className="card detail-card" aria-label="수행평가 내용">
          <AssessmentHead assessment={target} />
          <div className="assessment-desc detail-desc">
            <Markdown>{target.description}</Markdown>
          </div>
        </section>

        {children}
      </div>
    </main>
  );
}

export default AssessmentDetail;
