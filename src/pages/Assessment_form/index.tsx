import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import {
  createAssessment,
  getAssessment,
  getTeacherRooms,
  updateAssessment,
  type TeacherAssessment,
  type TeacherRoom,
} from "../../api/teacher";
import { useApi } from "../../hooks/useApi";
import { fromDateTimeInput, toDateTimeInput } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";
import "../Student_main/studentMain.css";
import "../Student_room/studentRoom.css";
import "../Teacher_room/teacherRoom.css";
import "../Teacher_room/teacherRoomPage.css";
import "./assessmentForm.css";

// 수행평가 등록: /teacher/room/:id/assessments/new
// 수행평가 수정: /teacher/assessments/:assessmentId/edit
function AssessmentFormPage() {
  const params = useParams();
  const isEdit = params.assessmentId !== undefined;
  const roomIdParam = Number(params.id);
  const assessmentId = Number(params.assessmentId);

  // 대상 반 목록 (+ 수정이면 기존 내용)
  const { data, error, reload } = useApi(async () => {
    const [roomRes, assessmentRes] = await Promise.all([
      getTeacherRooms(),
      isEdit ? getAssessment(assessmentId) : Promise.resolve(null),
    ]);
    const original = assessmentRes?.data ?? null;
    const roomId = original?.roomId ?? roomIdParam;
    const room = roomRes.data.find((r) => r.roomId === roomId);
    if (!room) throw new Error("담당하지 않는 방입니다");
    return { rooms: roomRes.data, room, original };
  }, [isEdit, assessmentId, roomIdParam]);

  return (
    <div className="student-page">
      <Header homePath="/teacher" />
      {data ? (
        // 불러온 값으로 폼을 처음 채우기 위해 key로 다시 만듦
        <AssessmentFormBody
          key={`${data.room.roomId}-${data.original?.assessmentId ?? "new"}`}
          rooms={data.rooms}
          room={data.room}
          original={data.original}
        />
      ) : (
        <PageStatus error={error} onRetry={reload} homePath="/teacher" />
      )}
    </div>
  );
}

type BodyProps = {
  rooms: TeacherRoom[]; // 대상 반 선택지
  room: TeacherRoom; // 이 화면을 연 방 (등록 후 돌아갈 방)
  original: TeacherAssessment | null; // 수정이면 기존 수행평가
};

function AssessmentFormBody({ rooms, room, original }: BodyProps) {
  const navigate = useNavigate();
  const isEdit = original !== null;

  // 폼 입력값 (수정이면 기존 값으로, 등록이면 방의 과목 / 방 하나 선택된 상태로 시작)
  const [subject, setSubject] = useState(original?.subject ?? room.subject);
  const [title, setTitle] = useState(original?.title ?? "");
  const [dueAt, setDueAt] = useState(original ? toDateTimeInput(original.dueAt) : ""); // datetime-local 값
  const [dateFocused, setDateFocused] = useState(false); // 마감일시 칸을 누른 상태 (안내 문구 → 날짜 칸)
  const [roomIds, setRoomIds] = useState<number[]>([room.roomId]);
  const [description, setDescription] = useState(original?.description ?? "");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // 수정할 때는 대상 반을 바꿀 수 없으므로 그 반만 보여줌
  const roomOptions = isEdit ? [room] : rooms;

  const canSubmit =
    subject.trim() !== "" &&
    title.trim() !== "" &&
    dueAt !== "" &&
    roomIds.length > 0 &&
    description.trim() !== "";

  const toggleRoom = (id: number) => {
    setRoomIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // 방 화면에서 들어왔으면 뒤로가기(히스토리 중복 방지), 주소로 바로 들어왔으면 방 화면으로
  const goBackToRoom = () => {
    const historyIndex = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIndex > 0) navigate(-1);
    else navigate(`/teacher/room/${room.roomId}`, { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || saving) return;

    const dueIso = fromDateTimeInput(dueAt);
    if (!isEdit && new Date(dueIso).getTime() <= Date.now()) {
      setError("마감일시는 지금 이후로 설정하세요");
      return;
    }

    const body = {
      subject: subject.trim(),
      title: title.trim(),
      description: description.trim(),
      dueAt: dueIso,
    };

    setSaving(true);
    setError("");
    try {
      if (original) await updateAssessment(original.assessmentId, body);
      else await createAssessment(roomIds, body);
      goBackToRoom();
    } catch (err) {
      setError(getErrorMessage(err, isEdit ? "수정하지 못했습니다" : "등록하지 못했습니다"));
      setSaving(false);
    }
  };

  return (
    <main className="room-page teacher-room assessment-form-page fit-screen">
      <div className="room-title">
        <h1>{isEdit ? "수행평가 수정" : "수행평가 등록"}</h1>
        <p>
          {room.title} 수행평가 {isEdit ? "수정" : "등록"}
        </p>
      </div>

      <form className="card assessment-form" onSubmit={handleSubmit} noValidate>
        {/* 왼쪽: 기본 정보 */}
        <div className="form-left">
          <label className="form-field">
            <span className="form-label">과목명</span>
            <input
              type="text"
              placeholder="과목명을 입력하세요"
              maxLength={20}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </label>

          <label className="form-field">
            <span className="form-label">수행평가 제목</span>
            <input
              type="text"
              placeholder="수행평가 제목을 입력하세요"
              maxLength={50}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <label className="form-field">
            <span className="form-label">마감일시</span>
            {/* 비어 있을 땐 안내 문구가 보이는 글자 칸, 누르면 날짜·시간 선택 칸으로 바뀜
                (날짜 칸은 placeholder를 지원하지 않아서) */}
            <input
              type={dueAt || dateFocused ? "datetime-local" : "text"}
              placeholder="마감일시를 입력하세요"
              value={dueAt}
              min={isEdit ? undefined : toDateTimeInput(new Date().toISOString())}
              onFocus={(e) => {
                setDateFocused(true);
                // 글자 칸 → 날짜 칸으로 바뀐 뒤 달력을 바로 띄움 (지원 안 하는 브라우저는 그냥 입력)
                const input = e.currentTarget;
                requestAnimationFrame(() => {
                  try {
                    input.showPicker?.();
                  } catch {
                    // 사용자 동작으로 열린 게 아니라고 막히면 무시
                  }
                });
              }}
              onBlur={() => setDateFocused(false)}
              onChange={(e) => setDueAt(e.target.value)}
              className={dueAt ? "" : "empty"}
            />
          </label>

          <fieldset className="form-field">
            <legend className="form-label">대상 반</legend>
            {isEdit && <p className="form-note">수정할 때는 대상 반을 바꿀 수 없어요</p>}

            <div className="target-rooms">
              {roomOptions.map((option) => (
                <label key={option.roomId} className="todo-check target-room">
                  <input
                    type="checkbox"
                    checked={roomIds.includes(option.roomId)}
                    onChange={() => toggleRoom(option.roomId)}
                    disabled={isEdit}
                  />
                  <span className="checkbox" aria-hidden="true">
                    <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
                      <path d="M1.5 5l3 3 6-6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <span className={roomIds.includes(option.roomId) ? "checked" : ""}>
                    {option.className}
                    {option.subject !== subject.trim() && ` (${option.subject})`}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {/* 오른쪽: 내용 + 등록 버튼 */}
        <div className="form-right">
          <label className="form-field form-content">
            <span className="form-label">내용</span>
            <textarea
              placeholder="내용을 입력하세요"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          {error && <p className="inline-error">{error}</p>}

          <button type="submit" className="form-submit" disabled={!canSubmit || saving}>
            {saving ? "저장 중..." : isEdit ? "수정하기" : "등록하기"}
          </button>
        </div>
      </form>
    </main>
  );
}

export default AssessmentFormPage;
