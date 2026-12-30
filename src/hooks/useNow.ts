import { useEffect, useState } from "react";

// intervalMs마다 다시 그리고 지금 시각(ms)을 돌려줌
// - 방 화면: 열어둔 채 마감 시각이 지나도 "마감"으로 바뀌게 (마감 판단은 utils/date.ts의 isPastDue)
// - AI 답변 칸: 로딩 경과 시간 / 1분 제한 남은 시간
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
