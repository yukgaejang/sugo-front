import { useEffect, useState } from "react";
import { openUntil, type Assessment } from "../../api/room";
import { isPastDue } from "../../utils/date";
import Markdown from "../../components/common/LazyMarkdown";
import AssessmentHead from "./AssessmentHead";

type Props = {
  assessments: Assessment[];
  selectedId: number | null; // 지금 보이는 수행평가 (= 제출 대상)
  onSelect: (id: number) => void; // 다른 수행평가로 넘김
  onOpenDetail: (id: number) => void; // "더보기" → 전체 화면 상세
};

// 수행평가 설명: 카드에 들어가는 만큼만 보이고, 넘칠 때만 아래를 흐리게 + "더보기"
// (마크다운은 제목 / 목록 여백 때문에 글자 수·줄 수로는 높이를 알 수 없어서 직접 잼)
function AssessmentDesc({ text, onMore }: { text: string; onMore: () => void }) {
  const [overflow, setOverflow] = useState(false);
  // 마크다운을 불러오는 동안 보이던 칸이 다 불러오면 새 칸으로 바뀌므로, 칸이 바뀔 때마다 다시 붙임
  const [el, setEl] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!el) return;

    const check = () => setOverflow(el.scrollHeight > el.clientHeight + 1);
    // 처음 그려질 때 / 화면 크기가 바뀔 때 / 마크다운을 다 불러왔을 때 / 이미지가 늦게 뜰 때 다시 잼
    const resize = new ResizeObserver(check);
    resize.observe(el);
    const content = new MutationObserver(check);
    content.observe(el, { childList: true, subtree: true });
    el.addEventListener("load", check, true);

    return () => {
      resize.disconnect();
      content.disconnect();
      el.removeEventListener("load", check, true);
    };
  }, [el, text]);

  return (
    <div className="assessment-desc">
      {/* 선생님이 마크다운으로 쓴 내용 (예전 일반 글도 줄바꿈 그대로 보임) */}
      <Markdown ref={setEl} className={overflow ? "clamped faded" : "clamped"}>
        {text}
      </Markdown>
      {overflow && (
        <button type="button" className="more-button" onClick={onMore}>
          ...더보기
        </button>
      )}
    </div>
  );
}

// 수행평가 넘기기: ‹ ● ○ ○ › (숫자 대신 동그라미, 지금 보는 것만 노란색)
function AssessmentPager({
  assessments,
  index,
  onSelect,
}: {
  assessments: Assessment[];
  index: number;
  onSelect: (id: number) => void;
}) {
  const go = (i: number) => onSelect(assessments[i].assessmentId);
  const last = assessments.length - 1;

  // 키보드 ← / → 로도 넘김
  // (글 입력 중 / 팝업이나 상세 화면이 떠 있을 때 / Ctrl·Alt 등과 같이 누를 때는 무시)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;

      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (document.querySelector(".modal-overlay, .assessment-detail")) return;

      const next = index + (e.key === "ArrowRight" ? 1 : -1);
      if (next < 0 || next > last) return;
      e.preventDefault();
      onSelect(assessments[next].assessmentId);
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [assessments, index, last, onSelect]);

  return (
    <nav className="assessment-pager" aria-label="수행평가 넘기기">
      <button
        type="button"
        className="pager-arrow"
        onClick={() => go(index - 1)}
        disabled={index === 0}
        aria-label="이전 수행평가"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <span className="pager-dots">
        {assessments.map((a, i) => (
          <button
            key={a.assessmentId}
            type="button"
            className={`pager-dot ${i === index ? "active" : ""}`}
            onClick={() => go(i)}
            aria-label={`${i + 1}번째 수행평가: ${a.title}`}
            aria-current={i === index ? "true" : undefined}
          />
        ))}
      </span>

      <button
        type="button"
        className="pager-arrow"
        onClick={() => go(index + 1)}
        disabled={index === last}
        aria-label="다음 수행평가"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </nav>
  );
}

// 수행평가는 한 번에 하나만 보여주고, 여러 개면 카드 위 동그라미로 넘김 (보이는 수행평가 = 제출 대상)
function AssessmentList({ assessments, selectedId, onSelect, onOpenDetail }: Props) {
  if (assessments.length === 0) {
    return (
      <section className="card assessment-empty">
        <div className="empty-state">
          <svg width="80" height="96" viewBox="0 0 80 96" fill="none" aria-hidden="true">
            <rect x="4" y="10" width="72" height="82" rx="10" stroke="#C4C4C4" strokeWidth="4" />
            <rect x="26" y="2" width="28" height="16" rx="8" fill="#FFFFFF" stroke="#C4C4C4" strokeWidth="4" />
            <path d="M24 52l11 11 21-22" stroke="#C4C4C4" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p>진행중인 수행평가가 없어요</p>
        </div>
      </section>
    );
  }

  const index = Math.max(
    0,
    assessments.findIndex((a) => a.assessmentId === selectedId)
  );
  const a = assessments[index];
  const closed = isPastDue(openUntil(a)); // 기각돼서 시한이 늘었으면 그때까지 진행중

  return (
    <div className="assessment-wrap">
      {/* 넘기기 버튼은 카드 위 (여러 개일 때만) */}
      {assessments.length > 1 && <AssessmentPager assessments={assessments} index={index} onSelect={onSelect} />}

      {/* key: 넘길 때마다 설명 길이를 새로 잼 */}
      <section key={a.assessmentId} className={`card assessment-card ${closed ? "closed" : ""}`}>
        <AssessmentHead assessment={a} />
        <AssessmentDesc text={a.description} onMore={() => onOpenDetail(a.assessmentId)} />
      </section>
    </div>
  );
}

export default AssessmentList;
