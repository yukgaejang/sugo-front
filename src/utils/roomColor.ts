// 학생이 방마다 고른 색 (달력의 수행평가 막대 + 방 카드의 색 동그라미)
// - 이 브라우저에만 저장 (서버에는 안 보냄), 로그인한 사람마다 따로
// - 안 고른 방은 방 번호로 자동 색(calendar.css의 tone-0 ~ tone-5, 다크 모드 색도 거기서)

import { getUser } from "./auth";

export type RoomColors = Record<number, string>; // roomId → "#RRGGBB"

// calendar.css의 tone-0 ~ tone-5와 같은 색 (색 고르는 창을 열 때 처음 보여줄 색)
const TONES = ["#A24BD1", "#3D7EF0", "#22A86B", "#F07A2E", "#E2508E", "#1FA5B5"];
export const TONE_COUNT = TONES.length; // 방이 6개보다 많으면 색을 돌려 씀

export const toneOf = (roomId: number) => ((roomId % TONE_COUNT) + TONE_COUNT) % TONE_COUNT;
export const defaultColorOf = (roomId: number) => TONES[toneOf(roomId)];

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
