import { useState } from "react";

// 입력칸 오류를 "다 쓰고 다음 칸으로 넘어갔을 때"만 보여 주기 위한 표시
// - 칸에서 나가면(onBlur) show → 그때 오류가 있으면 문구가 뜸
// - 다시 고치기 시작하면(onChange) hide → 쓰는 동안은 문구를 숨김
// - 버튼을 눌렀을 때는 show(...모든 칸)으로 한 번에 보여 줌
export function useBlurCheck<K extends string>() {
  const [shown, setShown] = useState<Partial<Record<K, boolean>>>({});

  const show = (...keys: K[]) =>
    setShown((prev) => {
      const next = { ...prev };
      keys.forEach((k) => (next[k] = true));
      return next;
    });

  const hide = (key: K) =>
    setShown((prev) => (prev[key] ? { ...prev, [key]: false } : prev));

  const isShown = (key: K) => shown[key] === true;

  return { show, hide, isShown };
}
