import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { findClassByCode, INVITE_CODE_LENGTH, joinRoom, type MyRoom } from "../../api/student";
import { formatShort, toKey } from "../../utils/date";
import JoinRoomModal from "../../components/common/JoinRoomModal";
import { defaultColorOf, toneOf, type RoomColors } from "../../utils/roomColor";

// 과목 이름이 길면 글씨를 줄여서 카드 안에 맞춤 ("사회" → 크게, "가전기기시스템SW개발" → 작게)
const subjectSize = (subject: string) => {
  const length = [...subject].length;
  return length > 10 ? "longer" : length > 6 ? "long" : "";
};

type Props = {
  rooms: MyRoom[];
  colors: RoomColors; // 학생이 고른 방 색 (없으면 자동 색)
  onColorChange: (roomId: number, color: string | null) => void; // null → 자동 색으로
  onJoined: (room: MyRoom) => void;
};

function RoomList({ rooms, colors, onColorChange, onJoined }: Props) {
  const navigate = useNavigate();
  const [showJoin, setShowJoin] = useState(false);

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
        <ul className="room-grid">
          {rooms.map((room) => {
            const next = room.nextAssessment;
            const color = colors[room.roomId];

            return (
              <li key={room.roomId}>
                <button
                  type="button"
                  className="room-item"
                  onClick={() => navigate(`/student/room/${room.roomId}`)}
                >
                  <span className={`room-subject ${subjectSize(room.subject)}`} title={room.subject}>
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
                    <span className="room-due">아직 등록된 과제가 없어요</span>
                  )}
                </button>

                {/* 오른쪽 위 색 동그라미: 누르면 색 고르는 창 → 고른 색이 달력의 이 방 마감 막대 색이 됨
                    (카드 버튼 밖에 둬서 눌러도 방으로 이동하지 않음) */}
                <label
                  className={`room-color tone-${toneOf(room.roomId)}`}
                  style={color ? { backgroundColor: color } : undefined}
                  title="달력 색 고르기"
                >
                  <input
                    type="color"
                    value={color ?? defaultColorOf(room.roomId)}
                    onChange={(e) => onColorChange(room.roomId, e.target.value)}
                    aria-label={`${room.subject} 달력 색 고르기`}
                  />
                </label>

                {/* 직접 고른 색이 있을 때만: 자동 색으로 되돌리기 */}
                {color && (
                  <button
                    type="button"
                    className="room-color-reset"
                    onClick={() => onColorChange(room.roomId, null)}
                    aria-label={`${room.subject} 달력 색을 기본 색으로`}
                    title="기본 색으로"
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path
                        d="M3.5 6.5A4.75 4.75 0 1 1 3.3 9.6M3.2 3v3.5h3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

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
