import { useEffect, useState } from "react";

// 화면을 열어둔 채 마감 시각이 지나도 "마감"으로 바뀌도록 주기적으로 다시 그림
// (반환값은 지금 시각 ms. 마감 판단은 utils/date.ts의 isPastDue가 그릴 때마다 Date.now()로 함)
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
