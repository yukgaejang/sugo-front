import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { WEEKDAYS, toKey, todayKey, formatLong } from "../../utils/date";
import { getSchoolSchedules, type SchoolSchedule } from "../../api/schoolSchedule";
import "./calendar.css";

// 달력에 표시할 일정 (학생: 할 일 + 참여한 방의 수행평가 마감 / 선생님: 수행평가 마감)
// 학사일정은 달력이 보고 있는 달 것을 직접 받아서 같이 보여 줌 (schoolGrades로 학년 거르기)
export type CalendarEvent = {
  id: number;
  date: string; // "YYYY-MM-DD"
  title: string;
  done?: boolean; // true면 줄 긋기
  // true면 날짜 아래 점 대신 색 막대 (학생 메인: 참여한 방의 수행평가 마감, 기본은 노란색)
  bar?: boolean;
  color?: string; // 학생이 그 방에 고른 색 ("#RRGGBB") → 있으면 노란색 대신 이 색
  href?: string; // 있으면 아래 목록에서 눌러서 이동 (수행평가 → 그 방)
  status?: string; // 목록 오른쪽 작은 글씨 ("제출 완료" / "미제출" 등)
};

const MAX_BARS = 3; // 하루에 마감이 더 많아도 막대는 3개까지 (목록에는 다 보임)

type Props = {
  events: CalendarEvent[];
  selected: string;
  onSelect: (key: string) => void;
  // 학사일정을 이 학년 것만 (학생: 참여한 방의 학년), 없으면 전체 (선생님)
  schoolGrades?: number[];
};

function Calendar({ events, selected, onSelect, schoolGrades }: Props) {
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

  // 보고 있는 달의 학사일정 (달을 넘기면 그 달 것을 받음, 못 받으면 학사일정만 빠짐)
  const monthKey = `${year}-${month + 1}`;
  const [school, setSchool] = useState<{ key: string; list: SchoolSchedule[] } | null>(null);
  useEffect(() => {
    let alive = true;
    getSchoolSchedules(year, month + 1).then(
      (list) => alive && setSchool({ key: `${year}-${month + 1}`, list }),
      () => alive && setSchool({ key: `${year}-${month + 1}`, list: [] })
    );
    return () => {
      alive = false;
    };
  }, [year, month]);
  const schoolByDate = groupSchool(school?.key === monthKey ? school.list : [], schoolGrades);

  // 1일 앞의 빈칸 + 1일~말일
  const firstWeekday = viewMonth.getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: lastDate }, (_, i) => toKey(new Date(year, month, i + 1))),
  ];

  // 날짜별 표시: 색이 있는 일정(수행평가)은 막대, 나머지(할 일 등)는 점
  const dotDates = new Set(events.filter((e) => !e.bar).map((e) => e.date));
  const barsByDate = new Map<string, CalendarEvent[]>();
  events.forEach((e) => {
    if (e.bar) barsByDate.set(e.date, [...(barsByDate.get(e.date) ?? []), e]);
  });
  // 고른 날 목록: 학사일정 → 수행평가 마감 → 할 일
  const selectedSchool = schoolByDate.get(selected) ?? [];
  const selectedItems = events
    .filter((e) => e.date === selected)
    .sort((a, b) => Number(!a.bar) - Number(!b.bar));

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
          const dayNum = Number(key.slice(-2));
          const school = schoolByDate.get(key) ?? [];
          const holiday = school.some((x) => x.holiday);
          const label = [
            bars.length > 0 && `수행평가 마감 ${bars.length}개`,
            school.length > 0 && `학사일정 ${school.map((x) => x.title).join(", ")}`,
          ].filter(Boolean);
          return (
            <button
              key={key}
              type="button"
              className={[
                "day",
                key === selected && "selected",
                key === today && "today",
                holiday && "holiday",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onSelect(key)}
              aria-label={label.length > 0 ? `${dayNum}일, ${label.join(", ")}` : undefined}
            >
              <span className="day-num">{dayNum}</span>
              {/* 학사일정: 날짜 아래 작은 글씨 (여러 개면 첫 번째 + 개수, 좁은 화면은 점)
                  일정이 없는 날도 빈 자리를 둬서 같은 줄 숫자 높이를 맞춤 */}
              <span className={`day-school${school.length > 0 ? "" : " empty"}`} aria-hidden="true">
                {school.length > 0 && <span className="day-school-text">{school[0].title}</span>}
                {school.length > 1 && <span className="day-school-more">+{school.length - 1}</span>}
              </span>
              {/* 막대가 있으면 할 일 점도 막대 줄 끝에 (숫자와 겹치지 않게 한 줄로) */}
              {bars.length > 0 ? (
                <span className="day-bars" aria-hidden="true">
                  {bars.slice(0, MAX_BARS).map((e) => (
                    <span key={e.id} className={`day-bar${e.color ? " custom" : ""}`} style={colorStyle(e)} />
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

        {selectedSchool.length + selectedItems.length > 0 ? (
          <ul className="detail-list">
            {selectedSchool.map((x) => (
              <li key={`s-${x.title}`} className="detail-school">
                <span className={`detail-school-tag${x.holiday ? " holiday" : ""}`}>{x.holiday ? "쉬는 날" : "학사"}</span>
                <span className="detail-schedule-title">{x.title}</span>
              </li>
            ))}
            {selectedItems.map((item) =>
              item.bar ? (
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

// 학사일정을 날짜별로 (같은 날 같은 이름은 한 번만, 학년을 고르면 그 학년 일정만)
const groupSchool = (list: SchoolSchedule[], grades?: number[]) => {
  const byDate = new Map<string, SchoolSchedule[]>();
  for (const x of list) {
    if (grades && grades.length > 0 && x.grades.length > 0 && !x.grades.some((g) => grades.includes(g))) continue;
    const day = byDate.get(x.date) ?? [];
    if (!day.some((d) => d.title === x.title)) byDate.set(x.date, [...day, x]);
  }
  return byDate;
};

// 고른 색이 있으면 그 색으로 (다크 모드에서도 고른 색 그대로)
const colorStyle = (e: CalendarEvent) => (e.color ? { backgroundColor: e.color } : undefined);

// 고른 날 목록의 수행평가 한 줄: 색 표시 + 제목 + 제출 상태
function ScheduleRow({ item }: { item: CalendarEvent }) {
  return (
    <>
      <span className={`detail-tone${item.color ? " custom" : ""}`} style={colorStyle(item)} aria-hidden="true" />
      <span className="detail-schedule-title">{item.title}</span>
      {item.status && <span className="detail-schedule-status">{item.status}</span>}
    </>
  );
}

export default Calendar;
