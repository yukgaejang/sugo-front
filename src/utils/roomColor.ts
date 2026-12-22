// 학생이 방마다 고른 색 (달력의 수행평가 막대 + 방 카드의 색 동그라미)
// - 이 브라우저에만 저장 (서버에는 안 보냄), 로그인한 사람마다 따로
// - 안 고른 방은 시그니처 노란색(#FFCE01, 다크 모드 색은 calendar.css → dark.generated.css)

import { getUser } from "./auth";

export type RoomColors = Record<number, string>; // roomId → "#RRGGBB"

// 안 고른 방의 색 (색 고르는 창을 열 때 처음 보여줄 색, calendar.css / studentHome.css와 같은 색)
export const DEFAULT_ROOM_COLOR = "#FFCE01";

const storageKey = () => `sugo-room-colors:${getUser()?.userId ?? "guest"}`;

export const loadRoomColors = (): RoomColors => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()) ?? "{}");
    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
};

export const saveRoomColors = (colors: RoomColors) => {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(colors));
  } catch {
    // 저장이 막혀 있어도(시크릿 창 등) 지금 화면에서는 고른 색이 보임
  }
};
