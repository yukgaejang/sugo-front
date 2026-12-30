import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { WEEKDAYS, toKey, todayKey, formatLong } from "../../utils/date";
import { getSchoolSchedules, type SchoolSchedule } from "../../api/schoolSchedule";
import "./calendar.css";

// 달력에 표시할 일정 (학생: 할 일 + 참여한 방의 수행평가 마감 / 선생님: 수행평가 마감 + 할 일)
// 학사일정은 달력이 보고 있는 달 것을 직접 받아서 같이 보여 줌 (schoolGrades로 학년 거르기)
export type CalendarEvent = {
  id: number;
  date: string; // "YYYY-MM-DD"
  title: string; // 아래 목록에 쓰는 긴 이름
  chip?: string; // 날짜 칸 칩에 쓰는 짧은 이름 (수행평가 이름), 없으면 title
  done?: boolean; // true면 줄 긋기
  // true면 수행평가 마감 (날짜 칸에 반 색 칩), 아니면 할 일 (회색 칩 하나로 묶어서)
  bar?: boolean;
  color?: string; // 그 방에 고른 색 ("#RRGGBB") → 있으면 노란색 대신 이 색
  href?: string; // 있으면 아래 목록에서 눌러서 이동 (수행평가 → 그 방)
  status?: string; // 목록 오른쪽 작은 글씨 ("제출 완료" / "미제출" 등)
};

const MAX_LANES = 2; // 한 주에 학사일정 띠는 2줄까지 (넘치면 "+N"에 더함, 목록에는 다 보임)
const MAX_DOTS = 3; // 점으로 보일 때(좁은 칸, 휴대폰) 수행평가 점은 3개까지
const SCHOOL_KEY = "sugo-calendar-school"; // 학사일정 보기 켜기/끄기 (이 브라우저에 기억, 기본은 켜짐)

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

  // 학사일정 보기 (끄면 띠 / 쉬는 날 빨간 숫자 / 목록의 학사일정이 다 빠지고, 서버에도 안 물어봄)
  const [showSchool, setShowSchool] = useState(() => localStorage.getItem(SCHOOL_KEY) !== "off");
  const toggleSchool = () => {
    localStorage.setItem(SCHOOL_KEY, showSchool ? "off" : "on");
    setShowSchool(!showSchool);
  };

  // 보고 있는 달의 학사일정 (달을 넘기면 그 달 것을 받음, 못 받으면 학사일정만 빠짐)
  const monthKey = `${year}-${month + 1}`;
  const [school, setSchool] = useState<{ key: string; list: SchoolSchedule[] } | null>(null);
  useEffect(() => {
    if (!showSchool) return;
    let alive = true;
    getSchoolSchedules(year, month + 1).then(
      (list) => alive && setSchool({ key: `${year}-${month + 1}`, list }),
      () => alive && setSchool({ key: `${year}-${month + 1}`, list: [] })
    );
    return () => {
      alive = false;
    };
  }, [year, month, showSchool]);
  const schoolByDate = groupSchool(showSchool && school?.key === monthKey ? school.list : [], schoolGrades);

  // 1일 앞의 빈칸 + 1일~말일 + 마지막 주 뒤 빈칸 → 7칸씩 주로 나눔
  const firstWeekday = viewMonth.getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: lastDate }, (_, i) => toKey(new Date(year, month, i + 1))),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  // 날짜별 일정: 수행평가 마감(bar)은 칩, 할 일은 날짜마다 회색 칩 하나로
  const byDate = new Map<string, CalendarEvent[]>();
  events.forEach((e) => byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]));

  // 고른 날 목록: 학사일정 → 수행평가 마감 → 할 일
  const selectedSchool = schoolByDate.get(selected) ?? [];
  const selectedItems = (byDate.get(selected) ?? []).slice().sort((a, b) => Number(!a.bar) - Number(!b.bar));

  return (
    <section className="card calendar-card">

      {/* 제목(왼쪽) + 월 이동(가운데) + 학사일정 보기(오른쪽) */}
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

        <button
          type="button"
          role="switch"
          aria-checked={showSchool}
          className={`cal-school-toggle${showSchool ? " on" : ""}`}
          onClick={toggleSchool}
        >
          <span className="cal-switch" aria-hidden="true">
            <span className="cal-switch-knob" />
          </span>
          학사일정 보기
        </button>
      </div>

      {/* 요일 */}
      <div className="cal-weekdays" aria-hidden="true">
        {WEEKDAYS.map((day, i) => (
          <span key={day} className={i === 0 ? "sun" : undefined}>{day}</span>
        ))}
      </div>

      {/* 주마다 한 줄: 날짜 칸 + 여러 날 잇는 학사일정 띠 + 수행평가 칩 */}
      <div className="cal-weeks">
        {weeks.map((days) => (
          <Week
            key={days.find(Boolean) ?? "empty"}
            days={days}
            byDate={byDate}
            schoolByDate={schoolByDate}
            selected={selected}
            today={today}
            onSelect={onSelect}
          />
        ))}
      </div>

      {/* 범례: 달력 아래 오른쪽에 작게 */}
      <ul className="cal-legend" aria-label="범례">
        {showSchool && (
          <>
            <li><span className="cal-legend-mark school" />학사일정</li>
            <li><span className="cal-legend-mark holiday" />공휴일</li>
          </>
        )}
        <li><span className="cal-legend-mark todo" />할 일</li>
      </ul>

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
                <span className={`detail-tag${x.holiday ? " holiday" : ""}`}>{x.holiday ? "쉬는 날" : "학사"}</span>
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
                <li key={`t-${item.id}`} className={`detail-todo${item.done ? " done" : ""}`}>
                  <span className="detail-tag todo">할 일</span>
                  <span className="detail-schedule-title">{item.title}</span>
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

type WeekProps = {
  days: (string | null)[];
  byDate: Map<string, CalendarEvent[]>;
  schoolByDate: Map<string, SchoolSchedule[]>;
  selected: string;
  today: string;
  onSelect: (key: string) => void;
};

// 한 주: 칸(버튼)은 주 전체 높이, 그 위에 학사일정 띠와 칩을 겹쳐 놓음 (띠/칩은 눌러도 아래 칸이 눌림)
function Week({ days, byDate, schoolByDate, selected, today, onSelect }: WeekProps) {
  const { segs, lanes, hiddenByCol } = layoutSchool(days, schoolByDate);

  // 칩이 몇 개 들어가는지 (화면 높이에 따라 달라서 직접 잼, 0이면 칩 대신 점)
  // 줄 높이(숫자 줄 / 띠 줄 / 칩 줄)와 칩 하나 높이를 재 두고, 날마다 띠가 없는 줄부터 칩을 채움
  const weekRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState<{ tracks: number[]; chipH: number; gap: number; pad: number } | null>(null);
  useLayoutEffect(() => {
    const week = weekRef.current;
    const row = rowRef.current;
    const probe = probeRef.current;
    if (!week || !row || !probe) return;
    const narrow = window.matchMedia("(max-width: 600px)");
    const measure = () => {
      if (narrow.matches) return setFit(null);
      const css = getComputedStyle(row);
      setFit({
        tracks: getComputedStyle(week).gridTemplateRows.split(" ").map((x) => parseFloat(x) || 0),
        chipH: probe.offsetHeight,
        gap: parseFloat(css.rowGap) || 0,
        pad: parseFloat(css.paddingTop) || 0,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(week);
    narrow.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      narrow.removeEventListener("change", measure);
    };
  }, [lanes]);

  // startTrack번째 줄(0 = 숫자 줄)부터 칸 끝까지 들어가는 칩 수
  const capFrom = (startTrack: number) => {
    if (!fit || fit.chipH <= 0) return 0;
    const room = fit.tracks.slice(startTrack).reduce((sum, h) => sum + h, 0) - fit.pad;
    return Math.max(0, Math.floor((room + fit.gap) / (fit.chipH + fit.gap)));
  };
  // 날마다 보이는 띠 바로 아래 줄 (띠가 없으면 숫자 줄 바로 아래)
  const firstFree = days.map((_, col) =>
    segs.reduce((n, s) => (s.lane < MAX_LANES && s.start <= col && col <= s.end ? Math.max(n, s.lane + 1) : n), 0)
  );

  const chipRow = lanes + 2;
  const style = {
    gridTemplateRows: `var(--cal-num-row) ${"var(--cal-lane-row) ".repeat(lanes)}minmax(0, 1fr)`,
  } as CSSProperties;

  return (
    <div ref={weekRef} className="cal-week" style={style}>
      {days.map((key, col) => {
        const place = { gridColumn: col + 1, gridRow: "1 / -1" };
        if (key === null) return <span key={`blank-${col}`} className="cal-cell blank" style={place} />;
        const dayNum = Number(key.slice(-2));
        const school = schoolByDate.get(key) ?? [];
        const items = byDate.get(key) ?? [];
        const deadlines = items.filter((e) => e.bar).length;
        const todos = items.length - deadlines;
        const label = [
          `${dayNum}일`,
          school.length > 0 && school.map((x) => x.title).join(", "),
          deadlines > 0 && `수행평가 마감 ${deadlines}개`,
          todos > 0 && `할 일 ${todos}개`,
        ].filter(Boolean);
        return (
          <button
            key={key}
            type="button"
            className={[
              "cal-cell",
              key === selected && "selected",
              key === today && "today",
              (col === 0 || school.some((x) => x.holiday)) && "red",
            ]
              .filter(Boolean)
              .join(" ")}
            style={place}
            onClick={() => onSelect(key)}
            aria-label={label.join(", ")}
            aria-pressed={key === selected}
          >
            <span className="cal-num">{dayNum}</span>
          </button>
        );
      })}

      {/* 학사일정 띠: 같은 이름이 이어지는 날은 한 띠로 (주가 바뀌면 끊김) */}
      {segs
        .filter((s) => s.lane < MAX_LANES)
        .map((s) => (
          <span
            key={`${s.title}-${s.start}`}
            className={`cal-school${s.holiday ? " holiday" : ""}`}
            style={{ gridColumn: `${s.start + 1} / ${s.end + 2}`, gridRow: s.lane + 2 }}
            aria-hidden="true"
          >
            {s.title}
          </span>
        ))}

      {/* 칩 줄 높이 재는 자리 (보이지 않음) */}
      <div ref={rowRef} className="cal-chip-row" style={{ gridColumn: "1 / -1", gridRow: chipRow }} aria-hidden="true">
        <span ref={probeRef} className="cal-chip cal-probe">가</span>
      </div>

      {days.map((key, col) =>
        key === null ? null : (
          <DayChips
            key={`chips-${key}`}
            items={byDate.get(key) ?? []}
            extra={hiddenByCol[col]}
            cap={capFrom(firstFree[col] + 1)}
            col={col}
            fromRow={firstFree[col] + 2}
          />
        )
      )}
    </div>
  );
}

// 하루 칸의 칩: 들어가는 만큼만 보이고 나머지 개수는 날짜 숫자 줄 오른쪽에 "+N" (칸이 너무 낮으면 색 점으로)
type DayChipsProps = { items: CalendarEvent[]; extra: number; cap: number; col: number; fromRow: number };
function DayChips({ items, extra, cap, col, fromRow }: DayChipsProps) {
  const style = { gridColumn: col + 1, gridRow: `${fromRow} / -1` };
  const deadlines = items.filter((e) => e.bar);
  const todos = items.filter((e) => !e.bar);
  if (deadlines.length + todos.length + extra === 0) return null;

  if (cap === 0) {
    return (
      <div className="cal-dots" style={style} aria-hidden="true">
        {deadlines.slice(0, MAX_DOTS).map((e) => (
          <span key={e.id} className="cal-dot" style={chipColor(e)} />
        ))}
        {todos.length > 0 && <span className="cal-dot todo" />}
        {/* 점으로 못 보인 것(3개 넘는 마감, 띠 줄이 모자란 학사일정)이 있으면 회색 "+" 하나 */}
        {(deadlines.length > MAX_DOTS || extra > 0) && <span className="cal-dot-more">+</span>}
      </div>
    );
  }

  const chips = [
    ...deadlines.map((e) => (
      <span key={`a-${e.id}`} className={`cal-chip${e.done ? " done" : ""}`} style={chipColor(e)}>
        <span className="cal-chip-text">{e.chip ?? e.title}</span>
      </span>
    )),
    ...(todos.length > 0
      ? [
          <span key="todo" className={`cal-chip todo${todos.every((t) => t.done) ? " done" : ""}`}>
            <span className="cal-chip-text">할 일 {todos.length}</span>
          </span>,
        ]
      : []),
  ];
  const shown = chips.slice(0, cap);
  const more = chips.length + extra - shown.length;

  return (
    <>
      {shown.length > 0 && (
        <div className="cal-chips" style={style} aria-hidden="true">
          {shown}
        </div>
      )}
      {more > 0 && (
        <span className="cal-more" style={{ gridColumn: col + 1, gridRow: 1 }} aria-hidden="true">
          +{more}
        </span>
      )}
    </>
  );
}

// 한 주의 학사일정 띠 자리 잡기: 이어지는 같은 이름은 한 띠로, 겹치면 아랫줄로
type Seg = { title: string; holiday: boolean; start: number; end: number; lane: number };
const layoutSchool = (days: (string | null)[], schoolByDate: Map<string, SchoolSchedule[]>) => {
  const segs: Seg[] = [];
  let open = new Map<string, Seg>();
  days.forEach((key, col) => {
    const next = new Map<string, Seg>();
    for (const x of key ? schoolByDate.get(key) ?? [] : []) {
      const prev = open.get(x.title);
      const seg = prev ?? { title: x.title, holiday: x.holiday, start: col, end: col, lane: -1 };
      if (prev) {
        prev.end = col;
        prev.holiday ||= x.holiday;
      } else {
        segs.push(seg);
      }
      next.set(x.title, seg);
    }
    open = next;
  });

  // 먼저 시작하는 띠부터, 같으면 긴 띠부터 빈 줄에
  const laneEnds: number[] = [];
  segs
    .slice()
    .sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start))
    .forEach((s) => {
      let lane = laneEnds.findIndex((end) => end < s.start);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = s.end;
      s.lane = lane;
    });

  // 줄이 모자라서 못 보인 띠는 그 날 "+N"에 더함
  const hiddenByCol = days.map(() => 0);
  segs.filter((s) => s.lane >= MAX_LANES).forEach((s) => {
    for (let c = s.start; c <= s.end; c++) hiddenByCol[c] += 1;
  });

  return { segs, lanes: Math.min(laneEnds.length, MAX_LANES), hiddenByCol };
};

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

// 칩 / 점 색: 고른 방 색이 있으면 그 색, 없으면 기본 노랑 (CSS에서 --chip-c로 받음)
const chipColor = (e: CalendarEvent) => (e.color ? ({ "--chip-c": e.color } as CSSProperties) : undefined);

// 고른 날 목록의 수행평가 한 줄: "마감" 표시(반 색) + 제목 + 제출 상태
function ScheduleRow({ item }: { item: CalendarEvent }) {
  return (
    <>
      <span className="detail-tag deadline" style={chipColor(item)}>마감</span>
      <span className="detail-schedule-title">{item.title}</span>
      {item.status && <span className="detail-schedule-status">{item.status}</span>}
    </>
  );
}

export default Calendar;
