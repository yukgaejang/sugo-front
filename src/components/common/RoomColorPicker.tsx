import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { DEFAULT_ROOM_COLOR, isDefaultColor } from "../../utils/roomColor";
import "./roomColorPicker.css";

// 방 색 동그라미 + 누르면 뜨는 색 고르기 창 (학생 메인 / 선생님 메인 방 목록)
// - 브라우저 기본 색 창은 꾸밀 수 없어서 직접 만듦: 우리 색 몇 개 + 직접 고르기(색 판, react-colorful)
// - 기본(노랑)을 고르면 그 방 색을 지워서 기본 상태로 (useRoomColors)

// 고를 수 있는 색 (기본 노랑이 맨 앞, 달력 막대에 써도 글씨가 잘 보이는 색)
const PALETTE = [
  { name: "기본 노랑", value: DEFAULT_ROOM_COLOR },
  { name: "주황", value: "#F59E42" },
  { name: "빨강", value: "#E5534B" },
  { name: "분홍", value: "#EC7FA9" },
  { name: "보라", value: "#8B7CF6" },
  { name: "파랑", value: "#4C8DF6" },
  { name: "하늘", value: "#4CC3E0" },
  { name: "초록", value: "#4CAF7A" },
  { name: "갈색", value: "#A47551" },
  { name: "회색", value: "#8C8778" },
];

const PANEL_WIDTH = 220;
const PANEL_HEIGHT = 176;
const BOARD_HEIGHT = 196; // 직접 고르기 색 판을 펼치면 늘어나는 높이
const GAP = 8;

type Props = {
  color?: string; // 고른 색 (없으면 기본 노랑)
  onChange: (color: string) => void;
  label: string; // 화면 읽기용 이름 (예: "2학년 3반 달력 색 고르기")
};

function RoomColorPicker({ color, onChange, label }: Props) {
  const [pos, setPos] = useState<CSSProperties | null>(null); // 열려 있으면 창 위치
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [board, setBoard] = useState(false); // 직접 고르기 색 판을 펼쳤는지
  const open = pos !== null;
  const close = () => {
    setPos(null);
    setBoard(false);
  };

  // 동그라미 바로 아래에 띄움 (화면 끝에 닿으면 안쪽 / 위로)
  // - 카드가 내용을 잘라내도(overflow) 가려지지 않게 body에 붙이고 화면 기준 위치로 둠
  const place = (withBoard: boolean): CSSProperties => {
    const r = buttonRef.current!.getBoundingClientRect();
    const height = PANEL_HEIGHT + (withBoard ? BOARD_HEIGHT : 0);
    const left = Math.max(GAP, Math.min(r.left, window.innerWidth - PANEL_WIDTH - GAP));
    const below = r.bottom + GAP;
    const top = below + height > window.innerHeight ? Math.max(GAP, r.top - height - GAP) : below;
    return { left, top };
  };
  const toggle = () => (open ? close() : setPos(place(false)));
  const toggleBoard = () => {
    setBoard(!board);
    setPos(place(!board));
  };

  // 열면 고른 색(없으면 첫 색)으로 포커스 → 키보드로 바로 고를 수 있음 (창이 body 끝에 붙어 있어서)
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    (panel?.querySelector<HTMLElement>(".color-swatch.selected") ?? panel?.querySelector<HTMLElement>(".color-swatch"))?.focus();
  }, [open]);

  // 창 밖을 누르거나 Esc면 닫기, 스크롤 / 화면 크기가 바뀌면 동그라미를 따라감
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !buttonRef.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      buttonRef.current?.focus();
    };
    const onMove = () => setPos(place(board));
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, board]);

  const current = (color ?? DEFAULT_ROOM_COLOR).toUpperCase();
  const isCustom = !PALETTE.some((p) => p.value === current);

  const pick = (value: string) => {
    onChange(value);
    close();
    buttonRef.current?.focus();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="room-color"
        style={color ? { backgroundColor: color } : undefined}
        title="달력 색 고르기"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
      />

      {open &&
        createPortal(
          <div ref={panelRef} className="color-picker" role="dialog" aria-label={label} style={pos}>
            <p className="color-picker-title">달력 색</p>

            <div className="color-picker-grid">
              {PALETTE.map((p) => {
                const selected = p.value === current;
                return (
                  <button
                    key={p.value}
                    type="button"
                    className={`color-swatch${isDefaultColor(p.value) ? " default" : ""}${selected ? " selected" : ""}`}
                    style={isDefaultColor(p.value) ? undefined : { backgroundColor: p.value }}
                    title={p.name}
                    aria-label={p.name}
                    aria-pressed={selected}
                    onClick={() => pick(p.value)}
                  />
                );
              })}
            </div>

            {/* 목록에 없는 색: 누르면 아래에 색 판이 펼쳐짐 (끄는 동안 바로 바뀜) */}
            <button
              type="button"
              className={`color-picker-custom${isCustom ? " selected" : ""}${board ? " open" : ""}`}
              aria-expanded={board}
              onClick={toggleBoard}
            >
              <span className="color-picker-custom-dot" style={isCustom ? { background: current } : undefined} />
              직접 고르기
              <span className="color-picker-custom-arrow" aria-hidden="true" />
            </button>

            {board && (
              <div className="color-picker-board">
                <HexColorPicker color={current} onChange={(c) => onChange(c.toUpperCase())} />
                <div className="color-picker-hex">
                  <span className="color-picker-hex-dot" style={{ background: current }} />
                  <HexColorInput
                    color={current}
                    onChange={(c) => onChange(c.toUpperCase())}
                    prefixed
                    aria-label="색 코드"
                  />
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}

export default RoomColorPicker;
