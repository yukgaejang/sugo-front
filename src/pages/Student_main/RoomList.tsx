import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { findClassByCode, INVITE_CODE_LENGTH, joinRoom, type MyRoom } from "../../api/student";
import { formatShort, toKey } from "../../utils/date";
import JoinRoomModal from "../../components/common/JoinRoomModal";

// 과목 이름이 길면 글씨를 줄여서 카드 안에 맞춤 ("사회" → 크게, "가전기기시스템SW개발" → 작게)
const subjectSize = (subject: string) => {
  const length = [...subject].length;
  return length > 10 ? "longer" : length > 6 ? "long" : "";
};

type Props = {
  rooms: MyRoom[];
  onJoined: (room: MyRoom) => void;
};

function RoomList({ rooms, onJoined }: Props) {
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
