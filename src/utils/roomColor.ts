// 방마다 고른 색 (달력의 수행평가 막대 + 방 카드의 색 동그라미, 학생 / 선생님 공용)
// - 실제 서버: PUT /api/classrooms/{id}/color로 저장, 방 목록의 color로 받음 (serverCommon.ts)
// - 더미 모드: 아래 함수로 이 브라우저에 저장, 로그인한 사람마다 따로
// - 안 고른 방은 시그니처 노란색(#FFCE01, 다크 모드 색은 calendar.css → dark.generated.css)

import { getUser } from "./auth";

export type RoomColors = Record<number, string>; // roomId → "#RRGGBB"

// 안 고른 방의 색 (색 고르는 창을 열 때 처음 보여줄 색, calendar.css / studentHome.css와 같은 색)
export const DEFAULT_ROOM_COLOR = "#FFCE01";

// 노란색을 다시 고르면 "고른 색"이 아니라 기본 상태로 (다크 모드 노란색 / 고른 날 흰 막대가 기본과 같게)
// - 색 입력칸 값은 소문자("#ffce01")로 들어와서 대소문자 무시하고 비교
export const isDefaultColor = (color: string) => color.toUpperCase() === DEFAULT_ROOM_COLOR;

const storageKey = () => `sugo-room-colors:${getUser()?.userId ?? "guest"}`;

export const loadRoomColors = (): RoomColors => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()) ?? "{}");
    if (!saved || typeof saved !== "object") return {};
    // 예전에 노란색을 "고른 색"으로 저장해 둔 방도 기본 상태로
    return Object.fromEntries(
      Object.entries(saved as Record<string, unknown>).filter(([, color]) => typeof color === "string" && !isDefaultColor(color))
    ) as RoomColors;
  } catch {
    return {};
  }
};

// 더미 모드에서 방 색 하나 저장 (null이면 기본 색으로)
export const saveRoomColor = async (roomId: number, color: string | null) => {
  const colors = loadRoomColors();
  if (color) colors[roomId] = color;
  else delete colors[roomId];
  saveRoomColors(colors);
};

export const saveRoomColors = (colors: RoomColors) => {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(colors));
  } catch {
    // 저장이 막혀 있어도(시크릿 창 등) 지금 화면에서는 고른 색이 보임
  }
};
