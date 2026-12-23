import { useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  INVITE_CODE_LENGTH,
  findTeacherClassByCode,
  joinRoomAsTeacher,
  type TeacherAssessment,
  type TeacherRoom,
} from "../../api/teacher";
import JoinRoomModal from "../../components/common/JoinRoomModal";
import CreateRoomModal from "./CreateRoomModal";
import classEmptyIcon from "../../assets/class-empty.svg";
import { isPastDue } from "../../utils/date";
import { DEFAULT_ROOM_COLOR, type RoomColors } from "../../utils/roomColor";

// 방마다 가장 빠른 (아직 안 지난) 마감 시각
const nextDueByRoom = (assessments: TeacherAssessment[]) => {
  const next = new Map<number, number>();
  for (const a of assessments) {
    if (isPastDue(a.dueAt)) continue;
    const t = new Date(a.dueAt).getTime();
    const prev = next.get(a.roomId);
    if (prev === undefined || t < prev) next.set(a.roomId, t);
  }
  return next;
};

type Props = {
  rooms: TeacherRoom[];
  assessments: TeacherAssessment[]; // 마감 빠른 반을 위로 올릴 때 씀
  colors: RoomColors; // 선생님이 고른 방 색 (없으면 노란색)
  onColorChange: (roomId: number, color: string) => void;
  onAdded: (room: TeacherRoom) => void;
};

function ClassList({ rooms, assessments, colors, onColorChange, onAdded }: Props) {
  const navigate = useNavigate();
  const [popup, setPopup] = useState<"join" | "create" | null>(null);
  const paletteId = useId(); // 색 고르는 창의 추천 색 목록 (아래 datalist)

  // 마감이 빠른 반이 위로 (진행 중인 수행평가가 없는 반은 맨 아래, 그 안에서는 반 이름순) - 학생 방 목록과 같은 방식
  const nextDue = nextDueByRoom(assessments);
  const sorted = [...rooms].sort((a, b) => {
    const ad = nextDue.get(a.roomId);
    const bd = nextDue.get(b.roomId);
    if (ad !== undefined && bd !== undefined && ad !== bd) return ad - bd;
    if ((ad === undefined) !== (bd === undefined)) return ad !== undefined ? -1 : 1;
    return a.className.localeCompare(b.className, "ko", { numeric: true });
  });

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
        <div className="empty-state class-list-empty">
          <img src={classEmptyIcon} className="class-list-empty-icon" alt="" aria-hidden="true" />
          <p>아직 등록된 방이 없어요</p>
        </div>
      ) : (
        <ul className="room-grid room-rows">
          {sorted.map((room) => {
            const color = colors[room.roomId];

            return (
              <li key={room.roomId}>
                <button
                  type="button"
                  className="room-item"
                  onClick={() => navigate(`/teacher/room/${room.roomId}`)}
                >
                  {/* 한 줄: 반 | 학생 수 | 진행중 수행평가 수 */}
                  <span className="room-subject" title={room.className}>
                    {room.className}
                  </span>
                  <span className="room-due">학생 {room.studentCount ?? "-"}명</span>
                  <span className={`class-open-count${room.openCount === 0 ? " none" : ""}`}>
                    {room.openCount === 0 ? "진행 없음" : `진행중 ${room.openCount ?? "-"}개`}
                  </span>
                </button>

                {/* 왼쪽 색 동그라미: 누르면 색 고르는 창 → 고른 색이 달력의 이 반 마감 막대 색이 됨
                    (줄 버튼 밖에 둬서 눌러도 방으로 이동하지 않음) */}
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
                    aria-label={`${room.className} 달력 색 고르기`}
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

      {popup === "join" && (
        <JoinRoomModal
          joinedIds={rooms.map((r) => r.roomId)}
          findByCode={findTeacherClassByCode}
          codeLength={INVITE_CODE_LENGTH}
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
