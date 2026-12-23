import { useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { findClassByCode, INVITE_CODE_LENGTH, joinRoom, type MyRoom } from "../../api/student";
import { formatShort, toKey } from "../../utils/date";
import JoinRoomModal from "../../components/common/JoinRoomModal";
import { DEFAULT_ROOM_COLOR, type RoomColors } from "../../utils/roomColor";

// 마감이 빠른 방이 위로 (다음 과제가 없는 방은 맨 아래, 그 안에서는 과목 이름순)
const byNextDue = (a: MyRoom, b: MyRoom) => {
  const ad = a.nextAssessment?.dueAt;
  const bd = b.nextAssessment?.dueAt;
  if (ad && bd) return new Date(ad).getTime() - new Date(bd).getTime();
  if (ad || bd) return ad ? -1 : 1;
  return a.subject.localeCompare(b.subject, "ko");
};

type Props = {
  rooms: MyRoom[];
  colors: RoomColors; // 학생이 고른 방 색 (없으면 노란색)
  onColorChange: (roomId: number, color: string) => void;
  onJoined: (room: MyRoom) => void;
};

function RoomList({ rooms, colors, onColorChange, onJoined }: Props) {
  const navigate = useNavigate();
  const [showJoin, setShowJoin] = useState(false);
  const paletteId = useId(); // 색 고르는 창의 추천 색 목록 (아래 datalist)

  return (
    <section className="card room-card">
      <div className="room-header">
        <h2 className="card-title">수행평가 방 목록</h2>

        <button type="button" className="room-join" onClick={() => setShowJoin(true)}>
          방 참여
        </button>
      </div>

      {/* 목록 (없으면 빈 화면) */}
      {rooms.length === 0 ? (
        <div className="empty-state">
          <svg width="92" height="84" viewBox="0 0 92 84" fill="none" aria-hidden="true">
            <path d="M22 80V4h48v76" stroke="#C4C4C4" strokeWidth="4" />
            <path d="M2 80h88" stroke="#C4C4C4" strokeWidth="4" />
            <path d="M58 38v10" stroke="#C4C4C4" strokeWidth="4" />
          </svg>
          <p>아직 등록된 방이 없어요</p>
        </div>
      ) : (
        <ul className="room-grid room-rows">
          {[...rooms].sort(byNextDue).map((room) => {
            const next = room.nextAssessment;
            const color = colors[room.roomId];

            return (
              <li key={room.roomId}>
                <button
                  type="button"
                  className="room-item"
                  onClick={() => navigate(`/student/room/${room.roomId}`)}
                >
                  {/* 한 줄: 과목 | 마감일 | 제출 상태 */}
                  <span className="room-subject" title={room.subject}>
                    {room.subject}
                  </span>

                  {next ? (
                    <>
                      <span className="room-due">
                        {formatShort(toKey(new Date(next.dueAt)))} 마감
                      </span>
                      <span
                        className={`room-status ${next.submitted ? "submitted" : "not-submitted"}`}
                      >
                        {next.submitted ? "제출" : "미제출"}
                      </span>
                    </>
                  ) : (
                    <span className="room-due room-due-empty">과제 없음</span>
                  )}
                </button>

                {/* 오른쪽 위 색 동그라미: 누르면 색 고르는 창 → 고른 색이 달력의 이 방 마감 막대 색이 됨
                    (카드 버튼 밖에 둬서 눌러도 방으로 이동하지 않음) */}
                <label
                  className="room-color"
                  style={color ? { backgroundColor: color } : undefined}
                  title="달력 색 고르기"
                >
                  <input
                    type="color"
                    value={color ?? DEFAULT_ROOM_COLOR}
                    list={paletteId}
                    onChange={(e) => onColorChange(room.roomId, e.target.value)}
                    aria-label={`${room.subject} 달력 색 고르기`}
                  />
                </label>
              </li>
            );
          })}
        </ul>
      )}

      {/* 색 고르는 창의 추천 색: 기본 노란색 (지원하는 브라우저에서 한 번에 골라 기본 상태로 되돌림) */}
      <datalist id={paletteId}>
        <option value={DEFAULT_ROOM_COLOR} />
      </datalist>

      {showJoin && (
        <JoinRoomModal
          joinedIds={rooms.map((r) => r.roomId)}
          findByCode={findClassByCode}
          join={joinRoom}
          hint="코드는 담당 선생님께 문의해주세요"
          codeLength={INVITE_CODE_LENGTH}
          onJoined={(room) => {
            onJoined(room);
            setShowJoin(false);
          }}
          onClose={() => setShowJoin(false)}
        />
      )}
    </section>
  );
}

export default RoomList;
