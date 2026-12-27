import { useEffect, useRef, useState } from "react";
import { isDefaultColor, type RoomColors } from "../utils/roomColor";

// 색 코드 칸에 3자리(#FFF)를 넣어도 6자리(#FFFFFF)로 맞춤 (서버는 #RRGGBB만 받음)
const toSixDigits = (color: string) =>
  /^#[0-9a-f]{3}$/i.test(color) ? "#" + [...color.slice(1)].map((c) => c + c).join("") : color;

type RoomWithColor = { roomId: number; color: string | null };
type Save = (roomId: number, color: string | null) => Promise<unknown>;

// 방마다 고른 색 (방 목록의 색 동그라미에서 고름 → 달력 막대에도 같은 색)
// - 학생 메인 / 선생님 메인이 같이 씀, 처음 색은 방 목록의 color (서버에 사람마다 따로 저장)
// - 고르면 화면은 바로 바뀌고, 서버 저장은 다 고른 뒤 한 번만 (색 판을 끄는 동안 onChange가 계속 불림)
// - 저장에 실패하면 마지막으로 저장된 색으로 되돌림
export function useRoomColors(rooms: RoomWithColor[] | undefined, save: Save) {
  // 이 화면에서 바꾼 색 (roomId → 색, null이면 기본 노랑)
  const [edits, setEdits] = useState<Record<number, string | null>>({});
  const saved = useRef(new Map<number, string | null>()); // 이 화면에서 저장에 성공한 색
  const pending = useRef(new Map<number, { timer: number; color: string | null }>());
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  const colors: RoomColors = {};
  for (const room of rooms ?? []) {
    const color = room.roomId in edits ? edits[room.roomId] : room.color;
    if (color && !isDefaultColor(color)) colors[room.roomId] = color;
  }

  const send = (roomId: number, color: string | null) => {
    pending.current.delete(roomId);
    saveRef.current(roomId, color).then(
      () => saved.current.set(roomId, color),
      () =>
        setEdits((prev) => {
          // 그 사이에 다른 색을 새로 골랐으면(다음 저장이 기다리는 중이거나 화면 색이 다름) 그대로 둠
          if (pending.current.has(roomId) || prev[roomId] !== color) return prev;
          const next = { ...prev };
          if (saved.current.has(roomId)) next[roomId] = saved.current.get(roomId)!;
          else delete next[roomId]; // 처음 받은 색으로
          return next;
        })
    );
  };

  // 기본 노랑을 고르면 null로 보내서 기본 상태로 되돌림 (되돌리기 버튼 대신)
  const changeColor = (roomId: number, color: string) => {
    const six = toSixDigits(color).toUpperCase();
    const value = isDefaultColor(six) ? null : six;
    setEdits((prev) => ({ ...prev, [roomId]: value }));
    clearTimeout(pending.current.get(roomId)?.timer);
    const timer = window.setTimeout(() => send(roomId, value), 400);
    pending.current.set(roomId, { timer, color: value });
  };

  // 저장 전에 화면을 나가면(방으로 이동 등) 남은 색을 바로 저장
  useEffect(() => {
    const waiting = pending.current;
    return () => {
      for (const [roomId, { timer, color }] of waiting) {
        clearTimeout(timer);
        saveRef.current(roomId, color).catch(() => {});
      }
      waiting.clear();
    };
  }, []);

  return [colors, changeColor] as const;
}
