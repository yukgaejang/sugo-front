import { useState } from "react";
import { WEEKDAYS, toKey, todayKey, formatLong } from "../../utils/date";
import "./calendar.css";

// 달력에 표시할 일정 (학생: 할 일 / 선생님: 수행평가 마감)
export type CalendarEvent = {
  id: number;
  date: string; // "YYYY-MM-DD"
  title: string;
  done?: boolean; // true면 줄 긋기
};

type Props = {
  events: CalendarEvent[];
  selected: string;
  onSelect: (key: string) => void;
};

function Calendar({ events, selected, onSelect }: Props) {
  const today = todayKey();

  // 보고 있는 달 (항상 1일로 맞춰둠)
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();

  const moveMonth = (diff: number) => {
    setViewMonth(new Date(year, month + diff, 1));
  };

  // 1일 앞의 빈칸 + 1일~말일
  const firstWeekday = viewMonth.getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: lastDate }, (_, i) => toKey(new Date(year, month, i + 1))),
  ];

  // 일정이 있는 날짜 모음 (점 표시용)
  const dueDates = new Set(events.map((e) => e.date));
  const selectedItems = events.filter((e) => e.date === selected);

  return (
    <section className="card calendar-card">

      {/* 제목 + 월 이동 */}
      <div className="calendar-header">
        <h2 className="card-title">수행평가 달력</h2>

        <div className="month-nav">
          <button
            type="button"
            className="month-button"
            onClick={() => moveMonth(-1)}
            aria-label="이전 달"
          >
            ‹
          </button>
          <span className="month-label">
            {year}년 {month + 1}월
          </span>
          <button
            type="button"
            className="month-button"
            onClick={() => moveMonth(1)}
            aria-label="다음 달"
          >
            ›
          </button>
        </div>
      </div>

      {/* 요일 */}
      <div className="calendar-grid weekdays">
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>

      {/* 날짜 */}
      <div className="calendar-grid days">
        {cells.map((key, i) =>
          key === null ? (
            <span key={`empty-${i}`} />
          ) : (
            <button
              key={key}
              type="button"
              className={[
                "day",
                key === selected && "selected",
                key === today && "today",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onSelect(key)}
            >
              {Number(key.slice(-2))}
              {dueDates.has(key) && <span className="day-dot" />}
            </button>
          )
        )}
      </div>

      {/* 선택한 날짜의 일정 */}
      <div className="calendar-detail">
        <p className="detail-date">
          {formatLong(selected)}
          {selected === today && " · 오늘"}
        </p>

        {selectedItems.length > 0 ? (
          <ul className="detail-list">
            {selectedItems.map((item) => (
              <li key={item.id} className={item.done ? "done" : ""}>
                {item.title}
              </li>
            ))}
          </ul>
        ) : (
          <p className="detail-empty">등록된 일정이 없어요.</p>
        )}
      </div>

    </section>
  );
}

export default Calendar;
