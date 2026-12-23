import { useEffect, useState } from "react";
import { isDefaultColor, loadRoomColors, saveRoomColors } from "../utils/roomColor";

// 방마다 고른 색 (방 목록의 색 동그라미에서 고름 → 달력 막대에도 같은 색, 이 브라우저에 저장)
// - 학생 메인 / 선생님 메인이 같이 씀 (로그인한 사람마다 따로 저장)
export function useRoomColors() {
  const [colors, setColors] = useState(loadRoomColors);

  // 기본 노란색을 고르면 그 방 값을 지워서 기본 상태로 되돌림 (되돌리기 버튼 대신)
  const changeColor = (roomId: number, color: string) => {
    setColors((prev) => {
      const next = { ...prev };
      if (isDefaultColor(color)) delete next[roomId];
      else next[roomId] = color;
      return next;
    });
  };

  // 저장은 바뀐 뒤 조금 있다가 한 번만 (색 고르는 창에서 끌면 onChange가 계속 불림)
  useEffect(() => {
    const timer = setTimeout(() => saveRoomColors(colors), 300);
    return () => clearTimeout(timer);
  }, [colors]);

  return [colors, changeColor] as const;
}
