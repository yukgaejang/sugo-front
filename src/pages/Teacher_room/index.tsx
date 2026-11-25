import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import QnA from "../Student_room/QnA";
import AssessmentManager from "./AssessmentManager";
import DeleteRoomModal from "./DeleteRoomModal";
import type { Question } from "../../api/room";
import { answerRoomQuestion, getRoomAssessments, getRoomQuestions, getTeacherRoom } from "../../api/teacher";
import { useApi } from "../../hooks/useApi";
import { daysUntil } from "../../utils/date";
import "../Student_main/studentMain.css";
import "../Student_room/studentRoom.css";
import "./teacherRoom.css";
import "./teacherPage.css";
import "./teacherRoomPage.css";

function TeacherRoomPage() {
  const roomId = Number(useParams().id);
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  // 방 정보 / 수행평가 / Q&A를 한 번에 불러옴 (방이 바뀌면 다시)
  const { data, error, reload, setData } = useApi(async () => {
    const [room, assessments, questions] = await Promise.all([
      getTeacherRoom(roomId),
      getRoomAssessments(roomId),
      getRoomQuestions(roomId),
    ]);
    return { room: room.data, assessments: assessments.data, questions: questions.data };
  }, [roomId]);

  if (!data) {
    return (
      <div className="student-page">
        <Header homePath="/teacher" />
        <PageStatus error={error} onRetry={reload} homePath="/teacher" />
      </div>
    );
  }

  const { room, assessments, questions } = data;
  const openCount = assessments.filter((a) => daysUntil(a.dueAt) >= 0).length;

  const updateQuestions = (update: (prev: Question[]) => Question[]) => {
    setData((prev) => ({ ...prev, questions: update(prev.questions) }));
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.inviteCode);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="student-page">
      <Header
        homePath="/teacher"
        extraMenu={
          <button type="button" className="header-link danger" onClick={() => setShowDelete(true)}>
            방 삭제
          </button>
        }
      />

      {showDelete && (
        <DeleteRoomModal
          room={room}
          assessmentCount={assessments.length}
          onDeleted={() => navigate("/teacher", { replace: true })}
          onClose={() => setShowDelete(false)}
        />
      )}

      <main className="room-page teacher-page teacher-room fit-screen">
        <div className="teacher-room-head">
          <div className="room-title">
            <h1>{room.title}</h1>
            <p>
              진행중인 수행평가 {openCount}개 · 학생 {room.studentCount ?? "-"}명 · 초대 코드{" "}
              <button type="button" className="invite-inline" onClick={copyCode} title="복사">
                {room.inviteCode}
              </button>
              {copied && <span className="copied-text"> 복사됨</span>}
            </p>
          </div>

          <button
            type="button"
            className="register-button"
            onClick={() => navigate(`/teacher/room/${roomId}/assessments/new`)}
          >
            + 수행평가 등록
          </button>
        </div>

        <div className="room-layout teacher-room-layout">
          <div className="room-column">
            <AssessmentManager
              assessments={assessments}
              onDeleted={(id) =>
                setData((prev) => ({ ...prev, assessments: prev.assessments.filter((a) => a.assessmentId !== id) }))
              }
            />
          </div>

          <div className="room-column">
            <QnA
              roomId={roomId}
              questions={questions}
              onChange={updateQuestions}
              mode="teacher"
              answer={(questionId, content) => answerRoomQuestion(roomId, questionId, content)}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default TeacherRoomPage;
