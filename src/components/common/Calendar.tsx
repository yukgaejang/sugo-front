import { useState } from "react";
import { Link } from "react-router-dom";
import { WEEKDAYS, toKey, todayKey, formatLong } from "../../utils/date";
import { toneOf } from "../../utils/roomColor";
import "./calendar.css";

// 달력에 표시할 일정 (학생: 할 일 + 참여한 방의 수행평가 마감 / 선생님: 수행평가 마감)
export type CalendarEvent = {
  id: number;
  date: string; // "YYYY-MM-DD"
  title: string;
  done?: boolean; // true면 줄 긋기
  // 있으면 날짜 아래 점 대신 색 막대 (학생 메인: 방마다 다른 색의 수행평가 마감, calendar.css의 tone-0 ~ tone-5)
  tone?: number;
  color?: string; // 학생이 직접 고른 색 ("#RRGGBB") → 있으면 tone 색 대신 이 색
  href?: string; // 있으면 아래 목록에서 눌러서 이동 (수행평가 → 그 방)
  status?: string; // 목록 오른쪽 작은 글씨 ("제출 완료" / "미제출" 등)
};

const MAX_BARS = 3; // 하루에 마감이 더 많아도 막대는 3개까지 (목록에는 다 보임)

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

  // 날짜별 표시: 색이 있는 일정(수행평가)은 막대, 나머지(할 일 등)는 점
  const dotDates = new Set(events.filter((e) => e.tone === undefined).map((e) => e.date));
  const barsByDate = new Map<string, CalendarEvent[]>();
  events.forEach((e) => {
    if (e.tone !== undefined) barsByDate.set(e.date, [...(barsByDate.get(e.date) ?? []), e]);
  });
  // 고른 날 목록: 수행평가 마감을 먼저
  const selectedItems = events
    .filter((e) => e.date === selected)
    .sort((a, b) => Number(a.tone === undefined) - Number(b.tone === undefined));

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
        {cells.map((key, i) => {
          if (key === null) return <span key={`empty-${i}`} />;
          const bars = barsByDate.get(key) ?? [];
          const hasDot = dotDates.has(key);
          return (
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
              aria-label={bars.length > 0 ? `${Number(key.slice(-2))}일, 수행평가 마감 ${bars.length}개` : undefined}
            >
              {Number(key.slice(-2))}
              {/* 막대가 있으면 할 일 점도 막대 줄 끝에 (숫자와 겹치지 않게 한 줄로) */}
              {bars.length > 0 ? (
                <span className="day-bars" aria-hidden="true">
                  {bars.slice(0, MAX_BARS).map((e) => (
                    <span key={e.id} className={`day-bar tone-${toneOf(e.tone!)}${e.color ? " custom" : ""}`} style={colorStyle(e)} />
                  ))}
                  {hasDot && <span className="day-bar-dot" />}
                </span>
              ) : (
                hasDot && <span className="day-dot" />
              )}
            </button>
          );
        })}
      </div>

      {/* 선택한 날짜의 일정 */}
      <div className="calendar-detail">
        <p className="detail-date">
          {formatLong(selected)}
          {selected === today && " · 오늘"}
        </p>

        {selectedItems.length > 0 ? (
          <ul className="detail-list">
            {selectedItems.map((item) =>
              item.tone !== undefined ? (
                <li key={`a-${item.id}`} className="detail-schedule">
                  {item.href ? (
                    <Link to={item.href} className="detail-schedule-link">
                      <ScheduleRow item={item} />
                    </Link>
                  ) : (
                    <ScheduleRow item={item} />
                  )}
                </li>
              ) : (
                <li key={`t-${item.id}`} className={item.done ? "done" : ""}>
                  {item.title}
                </li>
              )
            )}
          </ul>
        ) : (
          <p className="detail-empty">등록된 일정이 없어요.</p>
        )}
      </div>

    </section>
  );
}

// 고른 색이 있으면 그 색으로 (다크 모드에서도 고른 색 그대로)
const colorStyle = (e: CalendarEvent) => (e.color ? { backgroundColor: e.color } : undefined);

// 고른 날 목록의 수행평가 한 줄: 색 표시 + 제목 + 제출 상태
function ScheduleRow({ item }: { item: CalendarEvent }) {
  return (
    <>
      <span className={`detail-tone tone-${toneOf(item.tone!)}${item.color ? " custom" : ""}`} style={colorStyle(item)} aria-hidden="true" />
      <span className="detail-schedule-title">{item.title}</span>
      {item.status && <span className="detail-schedule-status">{item.status}</span>}
    </>
  );
}

export default Calendar;
