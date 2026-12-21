export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

// Date -> "YYYY-MM-DD" (로컬 시간 기준)
export const toKey = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

// "YYYY-MM-DD" -> Date
export const fromKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const todayKey = () => toKey(new Date());

// 오늘로부터 n일 뒤의 "YYYY-MM-DD"
export const daysFromToday = (n: number) => {
  const date = new Date();
  date.setDate(date.getDate() + n);
  return toKey(date);
};

// "2026-07-15" -> "7/15"
export const formatShort = (key: string) => {
  const date = fromKey(key);
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

// "2026-07-15" -> "7월 15일 (수)"
export const formatLong = (key: string) => {
  const date = fromKey(key);
  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEKDAYS[date.getDay()]})`;
};

/* =========================
   ISO 날짜 문자열("2026-07-15T23:59:00")용
========================= */

// "7/15 (수) 23:59"
export const formatDateTime = (iso: string) => {
  const date = new Date(iso);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${date.getMonth() + 1}/${date.getDate()} (${WEEKDAYS[date.getDay()]}) ${hh}:${mm}`;
};

// 마감까지 남은 날 수 (오늘 마감 = 0, 지났으면 음수)
export const daysUntil = (iso: string) => {
  const due = new Date(iso);
  const today = new Date();
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const todayDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((dueDay.getTime() - todayDay.getTime()) / 86_400_000);
};

// 마감 시각이 지났는지 (날짜가 아니라 시각까지 비교: 오늘 16:20 마감이면 16:20부터 마감)
// - 진행중 / 마감 판단은 이걸로, D-day 숫자는 daysUntil로
export const isPastDue = (iso: string) => new Date(iso).getTime() < Date.now();

// "방금 전" / "5분 전" / "2시간 전" / "3일 전"
export const timeAgo = (iso: string) => {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "방금 전";
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  return `${Math.floor(hours / 24)}일 전`;
};

// "2026.07.15(수) 23:45"
export const formatFullDateTime = (iso: string) => {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}(${
    WEEKDAYS[date.getDay()]
  }) ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// ISO <-> <input type="datetime-local"> 값("2026-07-15T23:59", 로컬 시간)
export const toDateTimeInput = (iso: string) => {
  const date = new Date(iso);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${toKey(date)}T${hh}:${mm}`;
};

export const fromDateTimeInput = (value: string) => new Date(value).toISOString();
