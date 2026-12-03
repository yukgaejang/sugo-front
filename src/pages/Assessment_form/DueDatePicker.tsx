import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { WEEKDAYS, toKey, todayKey } from "../../utils/date";

/* =========================================================
   마감일시 선택 (브라우저 기본 날짜 창 대신 우리 색으로 만든 창)
   - 값은 기존과 같은 "YYYY-MM-DDTHH:mm" (datetime-local 값 모양) → 폼 코드는 그대로
   - 왼쪽 달력에서 날짜, 오른쪽에서 오전/오후 · 시 · 분 (날짜만 고르면 시간은 오후 11:59)
   - minDate가 있으면 그 전 날짜는 못 고름 (등록할 때 오늘 이전 막기)
========================================================= */

type Props = {
  value: string; // "" 또는 "YYYY-MM-DDTHH:mm"
  onChange: (value: string) => void;
  minDate?: string; // "YYYY-MM-DD"
  placeholder: string;
};

const DEFAULT_TIME = "23:59";
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1); // 1 ~ 12
const MINUTES = [...Array.from({ length: 12 }, (_, i) => i * 5), 59]; // 00, 05 ... 55, 59

const pad = (n: number) => String(n).padStart(2, "0");

// "23:59" → { pm: true, hour12: 11, minute: 59 }
const splitTime = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return { pm: h >= 12, hour12: h % 12 === 0 ? 12 : h % 12, minute: m };
};
const joinTime = (pm: boolean, hour12: number, minute: number) =>
  `${pad((hour12 % 12) + (pm ? 12 : 0))}:${pad(minute)}`;

// 입력칸에 보이는 글: 2026년 12월 15일 (화) 오후 11:59
const formatValue = (value: string) => {
  const [date, time] = value.split("T");
  const d = new Date(`${date}T00:00`);
  const { pm, hour12, minute } = splitTime(time);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]}) ${pm ? "오후" : "오전"} ${hour12}:${pad(minute)}`;
};

function DueDatePicker({ value, onChange, minDate, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const [date, time] = value ? value.split("T") : ["", DEFAULT_TIME];
  const { pm, hour12, minute } = splitTime(time);
  const today = todayKey();

  // 보고 있는 달 (고른 날짜가 있으면 그 달, 없으면 이번 달)
  const [viewMonth, setViewMonth] = useState(() => {
    const base = date ? new Date(`${date}T00:00`) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();

  // 바깥 클릭 / Esc로 닫기
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // 창 위치: 화면 기준(fixed)으로 입력칸 바로 아래, 아래 자리가 모자라면 위로 (폼 카드 밖으로 나가도 안 잘리게)
  useLayoutEffect(() => {
    const pop = popRef.current;
    const trigger = triggerRef.current;
    if (!open || !pop || !trigger) return;

    const place = () => {
      const t = trigger.getBoundingClientRect();
      const { width, height } = pop.getBoundingClientRect();
      const gap = 10;
      const margin = 8;

      let top = t.bottom + gap;
      if (top + height > window.innerHeight - margin) {
        const above = t.top - gap - height;
        top = above >= margin ? above : Math.max(margin, window.innerHeight - margin - height);
      }
      const left = Math.max(margin, Math.min(t.left, window.innerWidth - margin - width));

      pop.style.top = `${top}px`;
      pop.style.left = `${left}px`;
      pop.style.visibility = "visible";
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  // 열 때 고른 시 / 분이 보이게 스크롤
  useEffect(() => {
    if (!open) return;
    boxRef.current?.querySelectorAll<HTMLElement>(".time-col .selected").forEach((el) => {
      el.parentElement?.scrollTo({ top: el.offsetTop - el.parentElement.clientHeight / 2 + el.clientHeight / 2 });
    });
  }, [open]);

  const setDate = (key: string) => onChange(`${key}T${time}`);
  const setTime = (next: string) => onChange(`${date || (minDate && minDate > today ? minDate : today)}T${next}`);

  const toggle = () => {
    if (!open && date) setViewMonth(new Date(new Date(`${date}T00:00`).getFullYear(), new Date(`${date}T00:00`).getMonth(), 1));
    setOpen(!open);
  };

  // 달력 칸: 앞 빈칸 + 1일 ~ 말일
  const firstWeekday = viewMonth.getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: lastDate }, (_, i) => toKey(new Date(year, month, i + 1))),
  ];
  const prevDisabled = minDate !== undefined && toKey(new Date(year, month, 0)) < minDate;

  return (
    <div className="due-picker" ref={boxRef}>
      <button
        type="button"
        ref={triggerRef}
        className={`due-trigger ${value ? "" : "empty"} ${open ? "open" : ""}`}
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={value ? `마감일시 ${formatValue(value)}` : "마감일시 선택"}
      >
        <span>{value ? formatValue(value) : placeholder}</span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <div ref={popRef} className="due-popover" role="dialog" aria-label="마감일시 선택">
          {/* 왼쪽: 달력 */}
          <div className="due-calendar">
            <div className="due-month">
              <button
                type="button"
                className="due-nav"
                onClick={() => setViewMonth(new Date(year, month - 1, 1))}
                disabled={prevDisabled}
                aria-label="이전 달"
              >
                ‹
              </button>
              <strong>
                {year}년 {month + 1}월
              </strong>
              <button type="button" className="due-nav" onClick={() => setViewMonth(new Date(year, month + 1, 1))} aria-label="다음 달">
                ›
              </button>
            </div>

            <div className="due-grid due-weekdays">
              {WEEKDAYS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className="due-grid due-days">
              {cells.map((key, i) =>
                key === null ? (
                  <span key={`empty-${i}`} />
                ) : (
                  <button
                    key={key}
                    type="button"
                    className={["due-day", key === date && "selected", key === today && "today"].filter(Boolean).join(" ")}
                    onClick={() => setDate(key)}
                    disabled={minDate !== undefined && key < minDate}
                    aria-pressed={key === date}
                  >
                    {Number(key.slice(-2))}
                  </button>
                )
              )}
            </div>

            <div className="due-footer">
              <button
                type="button"
                className="due-link"
                onClick={() => {
                  const now = new Date();
                  setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setDate(today);
                }}
              >
                오늘
              </button>
              {value && (
                <button type="button" className="due-link" onClick={() => onChange("")}>
                  지우기
                </button>
              )}
            </div>
          </div>

          {/* 오른쪽: 시간 */}
          <div className="due-time">
            <p className="due-time-label">시간</p>
            <div className="time-cols">
              <div className="time-col" role="group" aria-label="오전 / 오후">
                {[false, true].map((p) => (
                  <button key={String(p)} type="button" className={p === pm ? "selected" : ""} onClick={() => setTime(joinTime(p, hour12, minute))}>
                    {p ? "오후" : "오전"}
                  </button>
                ))}
              </div>
              <div className="time-col" role="group" aria-label="시">
                {HOURS.map((h) => (
                  <button key={h} type="button" className={h === hour12 ? "selected" : ""} onClick={() => setTime(joinTime(pm, h, minute))}>
                    {h}시
                  </button>
                ))}
              </div>
              <div className="time-col" role="group" aria-label="분">
                {(MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b)).map((m) => (
                  <button key={m} type="button" className={m === minute ? "selected" : ""} onClick={() => setTime(joinTime(pm, hour12, m))}>
                    {pad(m)}분
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="due-done" onClick={() => setOpen(false)} disabled={!value}>
              확인
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DueDatePicker;
