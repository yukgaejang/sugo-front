import { useEffect, useRef, useState } from "react";
import type { Assessment } from "../../api/room";
import { daysUntil, formatDateTime } from "../../utils/date";
import Markdown from "../../components/common/LazyMarkdown";

type Props = {
  assessments: Assessment[];
  selectedId: number | null;
  onSelect: (id: number) => void;
};

// D-3 / D-Day / 마감
const dDayLabel = (days: number) => {
  if (days < 0) return "마감";
  if (days === 0) return "D-Day";
  return `D-${days}`;
};

// 수행평가 설명: 접힌 높이(6줄)보다 실제로 그려진 내용이 길 때만 "더보기"
// (마크다운은 제목 / 목록 여백 때문에 글자 수·줄 수로는 높이를 알 수 없어서 직접 잼)
function AssessmentDesc({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [overflow, setOverflow] = useState(false);
  // 마크다운을 불러오는 동안 보이던 칸이 다 불러오면 새 칸으로 바뀌므로, 칸이 바뀔 때마다 다시 붙임
  const [el, setEl] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!el || open) return; // 펼친 동안은 잴 수 없으니 접혀 있을 때 잰 값을 유지

    const check = () => setOverflow(el.scrollHeight > el.clientHeight + 1);
    // 처음 그려질 때 / 화면 폭이 바뀔 때 / 마크다운을 다 불러왔을 때 / 이미지가 늦게 뜰 때 다시 잼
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
  }, [el, text, open]);

  return (
    <div className="assessment-desc">
      {/* 선생님이 마크다운으로 쓴 내용 (예전 일반 글도 줄바꿈 그대로 보임) */}
      {/* 접혀 있고 잘릴 때는 아래쪽을 흐리게 (잘린 줄이 어색하지 않게) */}
      <Markdown ref={setEl} className={open ? "" : overflow ? "clamped faded" : "clamped"}>
        {text}
      </Markdown>
      {(overflow || open) && (
        <button type="button" className="more-button" onClick={() => setOpen(!open)}>
          {open ? "접기" : "...더보기"}
        </button>
      )}
    </div>
  );
}

// 한 화면 맞춤에서 수행평가는 한 장씩 보여줌 (studentRoomPage.css: 카드 하나 = 목록 칸 높이)
// - 마우스 휠 한 번에 정확히 한 카드씩 이동
//   (CSS scroll-snap만으로는 휠 한 칸(100px)이 다시 제자리로 돌아와서 직접 처리,
//    스크롤바 / 터치 / 키보드는 CSS scroll-snap이 처리)
// - 처음 열 때 고른 수행평가(첫 진행중)가 보이게 스크롤
// - 목록이 스크롤되지 않는 화면(좁은 화면 등)에서는 아무것도 안 함
function useOneByOne(selectedId: number | null) {
  const [list, setList] = useState<HTMLUListElement | null>(null);
  const scrolledRef = useRef(false);

  useEffect(() => {
    if (!list) return;

    let busy = false;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 1 || list.scrollHeight <= list.clientHeight + 1) return;

      const top = list.getBoundingClientRect().top;
      const bottom = top + list.clientHeight;
      const cards = [...list.children] as HTMLElement[];
      // 지금 목록 맨 위에 걸쳐 있는 카드
      const index = Math.max(
        0,
        cards.findIndex((card) => card.getBoundingClientRect().bottom > top + 1)
      );
      const rect = cards[index].getBoundingClientRect();

      // "더보기"로 펼쳐서 목록보다 긴 카드는 끝까지는 그냥 스크롤
      if (e.deltaY > 0 && rect.top <= top + 1 && rect.bottom > bottom + 1) return;
      if (e.deltaY < 0 && rect.top < top - 1) return;

      e.preventDefault();
      if (busy) return;

      const next = Math.min(cards.length - 1, Math.max(0, index + (e.deltaY > 0 ? 1 : -1)));
      if (next === index) return;

      busy = true;
      list.scrollBy({ top: cards[next].getBoundingClientRect().top - top, behavior: "smooth" });
      window.setTimeout(() => {
        busy = false;
      }, 450);
    };

    list.addEventListener("wheel", onWheel, { passive: false });

    // 스크롤바 폭만큼 목록을 오른쪽으로 넓혀서(--scrollbar-w) 스크롤바는 카드 바깥 빈 공간에,
    // 카드 폭은 아래 제출하기 카드와 똑같이 맞춤
    const measure = () => {
      list.style.setProperty("--scrollbar-w", `${list.offsetWidth - list.clientWidth}px`);
    };
    const resize = new ResizeObserver(measure);
    resize.observe(list);

    return () => {
      list.removeEventListener("wheel", onWheel);
      resize.disconnect();
    };
  }, [list]);

  useEffect(() => {
    if (!list || scrolledRef.current) return;
    scrolledRef.current = true;
    const target = list.querySelector<HTMLElement>(".assessment-card.selected");
    if (target) {
      list.scrollBy({ top: target.getBoundingClientRect().top - list.getBoundingClientRect().top });
    }
  }, [list, selectedId]);

  return setList;
}

function AssessmentList({ assessments, selectedId, onSelect }: Props) {
  const setList = useOneByOne(selectedId);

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

  return (
    <ul ref={setList} className="assessment-list">
      {assessments.map((a) => {
        const days = daysUntil(a.dueAt);
        const closed = days < 0;

        return (
          <li
            key={a.assessmentId}
            className={`card assessment-card ${
              a.assessmentId === selectedId ? "selected" : ""
            } ${closed ? "closed" : ""}`}
          >
            {/* 왼쪽: 클릭하면 제출 대상으로 선택 */}
            <button
              type="button"
              className="assessment-summary"
              onClick={() => onSelect(a.assessmentId)}
              disabled={closed}
              aria-pressed={a.assessmentId === selectedId}
            >
              <span className="assessment-badges">
                <span className={`badge ${closed ? "badge-closed" : "badge-dday"}`}>
                  {dDayLabel(days)}
                </span>
                {a.submitted && (
                  <span className="badge badge-submitted">{a.graded ? "채점 완료" : "제출 완료"}</span>
                )}
              </span>
              <span className="assessment-title">{a.title}</span>
              <span className="assessment-due">{formatDateTime(a.dueAt)} 마감</span>
            </button>

            {/* 오른쪽: 설명 */}
            <AssessmentDesc text={a.description} />
          </li>
        );
      })}
    </ul>
  );
}

export default AssessmentList;
