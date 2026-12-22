import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

type Page = {
  key: string;
  label: string; // 동그라미 버튼 이름 (화면 낭독기)
  content: ReactNode;
};

type Props = {
  pages: Page[];
  storageKey: string; // 마지막으로 본 페이지를 기억할 이름
};

// 마지막으로 본 페이지 (새로고침해도 그대로)
const loadPage = (key: string, count: number) => {
  const n = Number(localStorage.getItem(key));
  return Number.isInteger(n) && n >= 0 && n < count ? n : 0;
};

// 입력칸 안에서 누른 방향키는 글자 이동이라 페이지를 넘기지 않음
const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

// 카드 하나 안에서 옆으로 넘기는 페이지 (선생님 메인 오른쪽 위: 채점 대기 / 오늘의 할 일)
// - 오른쪽 위 ‹ ● ○ › : 동그라미를 누르면 그 페이지, 화살표로 앞 / 뒤
// - 카드 안에 포커스가 있을 때 ← → 방향키 (입력칸 안에서는 글자 이동)
// - 휴대폰 / 터치: 옆으로 밀기
// - 안 보이는 페이지는 inert라 Tab으로 들어가지 않음
function SidePager({ pages, storageKey }: Props) {
  const [page, setPageState] = useState(() => loadPage(storageKey, pages.length));
  const start = useRef<{ x: number; y: number } | null>(null);

  const setPage = (next: number) => {
    const n = (next + pages.length) % pages.length; // 끝에서 넘기면 처음으로
    setPageState(n);
    localStorage.setItem(storageKey, String(n));
  };

  const onKeyDown = (e: KeyboardEvent) => {
    // 팝업(portal)에서 올라온 키는 무시: React에선 portal 안 이벤트도 여기까지 올라옴
    if (!e.currentTarget.contains(e.target as Node)) return;
    if (isTyping(e.target) || e.defaultPrevented) return;
    if (e.key === "ArrowRight") setPage(page + 1);
    else if (e.key === "ArrowLeft") setPage(page - 1);
    else return;
    e.preventDefault();
  };

  // 옆으로 50px 넘게, 세로보다 가로로 더 많이 밀면 넘김 (목록 스크롤과 안 헷갈리게)
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse" || isTyping(e.target)) return;
    start.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) setPage(page + (dx < 0 ? 1 : -1));
  };

  return (
    <section
      className="card side-pager"
      aria-roledescription="넘기는 카드"
      aria-label={pages.map((p) => p.label).join(" / ")}
      onKeyDown={onKeyDown}
    >
      <div className="pager-nav">
        <button type="button" className="pager-arrow" aria-label="이전 페이지" onClick={() => setPage(page - 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14.5 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="pager-dots" role="tablist" aria-label="페이지">
          {pages.map((p, i) => (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={i === page}
              aria-label={p.label}
              className={`pager-dot${i === page ? " active" : ""}`}
              onClick={() => setPage(i)}
            />
          ))}
        </div>
        <button type="button" className="pager-arrow" aria-label="다음 페이지" onClick={() => setPage(page + 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9.5 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <div className="pager-viewport" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (start.current = null)}>
        <div className="pager-track" style={{ transform: `translateX(-${page * 100}%)` }}>
          {pages.map((p, i) => (
            <div
              key={p.key}
              className="pager-page"
              role="tabpanel"
              aria-label={p.label}
              aria-hidden={i !== page}
              inert={i !== page}
            >
              {p.content}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default SidePager;
