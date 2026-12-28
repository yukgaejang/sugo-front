import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { WEEKDAYS, toKey, todayKey } from "../../utils/date";

/* =========================================================
   마감일시 선택 (브라우저 기본 날짜 창 대신 우리 색으로 만든 창)
   - 값은 기존과 같은 "YYYY-MM-DDTHH:mm" (datetime-local 값 모양) → 폼 코드는 그대로
   - 왼쪽 달력에서 날짜, 오른쪽에서 오전/오후 · 시 · 분 (날짜만 고르면 시간은 23:59)
   - 오전 1 ~ 11시, 오후 12 ~ 23시 (24시간제)
   - minDate가 있으면 그 전 날짜는 못 고름 (등록할 때 오늘 이전 막기)
========================================================= */

type Props = {
  value: string; // "" 또는 "YYYY-MM-DDTHH:mm"
  onChange: (value: string) => void;
  minDate?: string; // "YYYY-MM-DD"
  placeholder: string;
};

const DEFAULT_TIME = "23:59";
// 시 (24시간제): 오전 1 ~ 11시, 오후 12 ~ 23시 (12시 = 낮 12시라 오후) → 12시간제의 "오전 12시"처럼 헷갈리는 시각이 없음
// (자정 0시는 고를 수 없음, 예전에 0시로 저장된 값만 오전 칸에 따로 보여 줌)
const AM_HOURS = Array.from({ length: 11 }, (_, i) => i + 1); // 1 ~ 11
const PM_HOURS = Array.from({ length: 12 }, (_, i) => i + 12); // 12 ~ 23
const MINUTES = [...Array.from({ length: 12 }, (_, i) => i * 5), 59]; // 00, 05 ... 55, 59

const pad = (n: number) => String(n).padStart(2, "0");

// 지금 시각 "HH:mm" (오늘 날짜를 고르면 이 시각까지는 못 고름)
const nowTime = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// 고를 수 있는 모든 시각 ("01:00" ~ "23:59", 분은 MINUTES, 자정 0시는 없음)
const ALL_TIMES = [...AM_HOURS, ...PM_HOURS].flatMap((h) => MINUTES.map((m) => `${pad(h)}:${pad(m)}`));

// "23:59" → { pm: true, hour: 23, minute: 59 } (오후 = 12시부터)
const splitTime = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return { pm: h >= 12, hour: h, minute: m };
};
const joinTime = (hour: number, minute: number) => `${pad(hour)}:${pad(minute)}`;
// 오전 ↔ 오후로 바꿀 때 시는 12시간 옮김 (9시 ↔ 21시, 0시는 12시로, 자정이 없어서 12시 → 11시)
const switchHalf = (hour: number, toPm: boolean) => {
  if (toPm) return hour >= 12 ? hour : hour + 12;
  if (hour < 12) return hour;
  return hour === 12 ? 11 : hour - 12;
};

// 입력칸에 보이는 글: 2026년 12월 15일 (화) 23:59 (앱의 다른 마감 표시처럼 24시간제)
const formatValue = (value: string) => {
  const [date, time] = value.split("T");
  const d = new Date(`${date}T00:00`);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]}) ${time}`;
};

function DueDatePicker({ value, onChange, minDate, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const [date, time] = value ? value.split("T") : ["", DEFAULT_TIME];
  const { pm, hour, minute } = splitTime(time);
  const hours = pm ? PM_HOURS : hour === 0 ? [0, ...AM_HOURS] : AM_HOURS;
  const today = todayKey();

  // 등록할 때 오늘을 고르면 지금보다 이른 시각은 막음 (예전 입력칸의 min과 같은 역할)
  const limitDate = (d: string) => minDate !== undefined && d === today;
  const pickDate = date || (minDate && minDate > today ? minDate : today); // 날짜 없이 시간부터 고르면 들어갈 날짜
  const limitNow = limitDate(pickDate) ? nowTime() : null;
  const isPast = (t: string) => limitNow !== null && t <= limitNow;

  // 지난 시각이면 같은 시의 가장 이른 가능한 분으로, 그것도 없으면 가장 이른 가능한 시각으로
  const fitTime = (d: string, t: string) => {
    if (!limitDate(d)) return t;
    const now = nowTime();
    if (t > now) return t;
    const later = ALL_TIMES.filter((x) => x > now);
    return later.find((x) => x.slice(0, 2) === t.slice(0, 2)) ?? later[0] ?? t;
  };

  // 보고 있는 달 (고른 날짜가 있으면 그 달, 없으면 이번 달)
  const [viewMonth, setViewMonth] = useState(() => {
    const base = date ? new Date(`${date}T00:00`) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();

  // 닫기: 확인 / Esc로 닫으면 포커스를 입력칸 버튼으로 돌려줌 (창 안 버튼이 사라져도 키보드 위치 유지)
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  // 바깥 클릭(터치 포함 pointerdown) / Esc로 닫기
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const inside = boxRef.current?.contains(document.activeElement);
      setOpen(false);
      if (inside) triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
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
    // 5주 달 ↔ 6주 달로 넘겨서 창 높이가 바뀌어도 다시 자리 잡음
    const resize = new ResizeObserver(place);
    resize.observe(pop);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      resize.disconnect();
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

  const setDate = (key: string) => onChange(`${key}T${fitTime(key, time)}`);
  const setTime = (next: string) => onChange(`${pickDate}T${fitTime(pickDate, next)}`);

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
                  <button
                    key={String(p)}
                    type="button"
                    className={p === pm ? "selected" : ""}
                    onClick={() => setTime(joinTime(switchHalf(hour, p), minute))}
                    disabled={isPast(p ? "23:59" : "11:59")}
                  >
                    {p ? "오후" : "오전"}
                  </button>
                ))}
              </div>
              <div className="time-col" role="group" aria-label="시">
                {hours.map((h) => (
                  <button
                    key={h}
                    type="button"
                    className={h === hour ? "selected" : ""}
                    onClick={() => setTime(joinTime(h, minute))}
                    disabled={isPast(joinTime(h, 59))}
                  >
                    {h}시
                  </button>
                ))}
              </div>
              <div className="time-col" role="group" aria-label="분">
                {(MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b)).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={m === minute ? "selected" : ""}
                    onClick={() => setTime(joinTime(hour, m))}
                    disabled={isPast(joinTime(hour, m))}
                  >
                    {pad(m)}분
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="due-done" onClick={() => close(true)} disabled={!value}>
              확인
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DueDatePicker;
