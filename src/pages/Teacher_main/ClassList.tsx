import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  findTeacherClassByCode,
  joinRoomAsTeacher,
  type TeacherRoom,
} from "../../api/teacher";
import JoinRoomModal from "../Student_main/JoinRoomModal";
import CreateRoomModal from "./CreateRoomModal";

type Props = {
  rooms: TeacherRoom[];
  onAdded: (room: TeacherRoom) => void;
};

function ClassList({ rooms, onAdded }: Props) {
  const navigate = useNavigate();
  const [popup, setPopup] = useState<"join" | "create" | null>(null);

  const close = () => setPopup(null);

  return (
    <section className="card room-card teacher-class-card">
      <div className="room-header">
        <h2 className="card-title">내 클래스</h2>

        <div className="room-header-buttons">
          <button type="button" className="room-join" onClick={() => setPopup("join")}>
            방 참여
          </button>
          <button type="button" className="room-join" onClick={() => setPopup("create")}>
            + 방 만들기
          </button>
        </div>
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
          {rooms.map((room) => (
            <li key={room.roomId}>
              <button
                type="button"
                className="room-item"
                onClick={() => navigate(`/teacher/room/${room.roomId}`)}
              >
                <span className="room-subject">{room.className}</span>
                <span className="room-due">
                  학생 {room.studentCount}명
                </span>
                <span className="class-open-count">진행중 {room.openCount}개</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {popup === "join" && (
        <JoinRoomModal
          joinedIds={rooms.map((r) => r.roomId)}
          findByCode={findTeacherClassByCode}
          join={joinRoomAsTeacher}
          hint="공동 담당 교사로 참여할 클래스의 초대 코드를 입력하세요"
          onJoined={(room) => {
            onAdded(room);
            close();
          }}
          onClose={close}
        />
      )}

      {popup === "create" && <CreateRoomModal onCreated={onAdded} onClose={close} />}
    </section>
  );
}

export default ClassList;
