import { useEffect, useId, useRef, useState } from "react";

/* =========================================================
   마크다운 사용법 (수행평가 등록 / 수정의 "내용" 오른쪽 위)
   "? 마크다운 사용법"을 누르면 안내 팝업이 내용 입력칸 위에 뜸
   - 왼쪽: 이렇게 쓰면 / 오른쪽: 학생 화면에 이렇게 보여요
   - X / Esc / 팝업 바깥 클릭으로 닫힘
========================================================= */

const EXAMPLES = [
  { code: "# 제목", view: <strong className="md-help-h1">제목</strong> },
  { code: "## 소제목", view: <strong className="md-help-h2">소제목</strong> },
  { code: "**굵게**", view: <strong>굵게</strong> },
  { code: "*기울임*", view: <em>기울임</em> },
  { code: "- 항목", view: <span className="md-help-item">항목</span> },
  { code: "1. 번호", view: <span className="md-help-num">번호</span> },
  { code: "> 인용문", view: <span className="md-help-quote">인용문</span> },
  { code: "[링크](주소)", view: <span className="md-help-link">링크</span> },
  { code: "`코드`", view: <code className="md-help-code">코드</code> },
  { code: "~~취소선~~", view: <del className="md-help-del">취소선</del> },
  { code: "- [ ] 할 일", view: <span className="md-help-check">할 일</span> },
  { code: "---", view: <span className="md-help-hr" aria-label="구분선" /> },
  { code: "| 칸 | 칸 |", view: <span className="md-help-note">표 (둘째 줄에 |---|---|)</span> },
  { code: "```js", view: <span className="md-help-note">코드 블록 (언어를 쓰면 색칠, ```로 닫기)</span> },
  { code: "$x^2$", view: <span>x<sup>2</sup> (수학 공식)</span> },
  { code: "<u>밑줄</u>", view: <u>밑줄</u> },
  { code: "<mark>형광펜</mark>", view: <mark className="md-help-mark">형광펜</mark> },
  { code: "H<sub>2</sub>O", view: <span>H<sub>2</sub>O</span> },
  { code: "<details>", view: <span className="md-help-note">접기 (&lt;summary&gt;제목&lt;/summary&gt;)</span> },
  { code: "각주[^1]", view: <span>각주<sup>1</sup> (아래 [^1]: 설명)</span> },
];

function MarkdownHelp() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  // 열리면 포커스를 팝업 안(닫기 버튼)으로 옮김
  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  // 열려 있을 때만: 바깥 클릭 / Esc로 닫기
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // 포커스가 팝업 / 버튼 안에 있을 때만 버튼으로 돌려줌 (내용 입력 중이면 그대로)
      const inside = wrapRef.current?.contains(document.activeElement);
      setOpen(false);
      if (inside) buttonRef.current?.focus();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="md-help" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="md-help-button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="8.6" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M7.7 7.6a2.4 2.4 0 014.6.9c0 1.6-2.3 1.9-2.3 3.4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="10" cy="14.4" r="1" fill="currentColor" />
        </svg>
        <span className="md-help-label">마크다운 사용법</span>
      </button>

      {open && (
        <div id={id} className="md-help-popup" role="dialog" aria-labelledby={`${id}-title`}>
          <div className="md-help-head">
            <p id={`${id}-title`} className="md-help-title">
              마크다운 사용법
            </p>
            <p className="md-help-desc">왼쪽처럼 쓰면 학생 화면에 오른쪽처럼 보여요</p>
            <button
              ref={closeRef}
              type="button"
              className="md-help-close"
              aria-label="마크다운 사용법 닫기"
              onClick={() => {
                setOpen(false);
                buttonRef.current?.focus();
              }}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <dl className="md-help-table">
            <div className="md-help-cols" aria-hidden="true">
              <span>이렇게 쓰면</span>
              <span>이렇게 보여요</span>
            </div>
            {EXAMPLES.map((ex) => (
              <div key={ex.code} className="md-help-row">
                <dt>
                  <code>{ex.code}</code>
                </dt>
                <dd>{ex.view}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

export default MarkdownHelp;
