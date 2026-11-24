import { useState } from "react";
import { useParams } from "react-router-dom";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import AssessmentList from "./AssessmentList";
import SubmitForm from "./SubmitForm";
import QnA from "./QnA";
import ScoreList from "./ScoreList";
import {
  getAssessments,
  getQuestions,
  getRoom,
  getScores,
  type Question,
} from "../../api/room";
import { useApi } from "../../hooks/useApi";
import { daysUntil } from "../../utils/date";
import "../Student_main/studentMain.css";
import "./studentRoom.css";
import "./studentRoomPage.css";

function StudentRoom() {
  const roomId = Number(useParams().id);

  // 방 정보 / 수행평가 / Q&A / 점수를 한 번에 불러옴 (방이 바뀌면 다시)
  const { data, error, reload, setData } = useApi(async () => {
    const [room, assessments, questions, scores] = await Promise.all([
      getRoom(roomId),
      getAssessments(roomId),
      getQuestions(roomId),
      getScores(roomId),
    ]);
    return {
      room: room.data,
      assessments: assessments.data,
      questions: questions.data,
      scores: scores.data,
    };
  }, [roomId]);

  // 사용자가 고른 제출 대상 (안 골랐거나 이 방에 없는 id면 아래에서 첫 진행중 수행평가로)
  const [pickedId, setPickedId] = useState<number | null>(null);

  if (!data) {
    return (
      <div className="student-page">
        <Header homePath="/student" />
        <PageStatus error={error} onRetry={reload} homePath="/student" />
      </div>
    );
  }

  const { room, assessments, questions, scores } = data;
  const isOpen = (dueAt: string) => daysUntil(dueAt) >= 0;
  const openCount = assessments.filter((a) => isOpen(a.dueAt)).length;

  const picked = assessments.find((a) => a.assessmentId === pickedId && isOpen(a.dueAt));
  const selected = picked ?? assessments.find((a) => isOpen(a.dueAt)) ?? null;

  // 제출이 끝나면 화면에서도 제출 완료로 바꾸고, 점수 확인(미제출 → 채점 전)은 서버에서 다시 받아옴
  const markSubmitted = async (assessmentId: number) => {
    setData((prev) => ({
      ...prev,
      assessments: prev.assessments.map((a) =>
        a.assessmentId === assessmentId ? { ...a, submitted: true } : a
      ),
    }));

    try {
      const res = await getScores(roomId);
      setData((prev) => ({ ...prev, scores: res.data }));
    } catch {
      // 점수 목록만 못 받은 경우 - 다음에 방에 들어올 때 다시 불러옴
    }
  };

  const updateQuestions = (update: (prev: Question[]) => Question[]) => {
    setData((prev) => ({ ...prev, questions: update(prev.questions) }));
  };

  return (
    <div className="student-page">
      <Header homePath="/student" />

      <main className="room-page student-room fit-screen">
        <div className="room-title">
          <h1>{room.title}</h1>
          <p>진행중인 수행평가 {openCount}개</p>
        </div>

        <div className="room-layout">
          <div className="room-column">
            <AssessmentList
              assessments={assessments}
              selectedId={selected?.assessmentId ?? null}
              onSelect={setPickedId}
            />
            <SubmitForm target={selected} onSubmitted={markSubmitted} />
          </div>

          <div className="room-column">
            <QnA roomId={roomId} questions={questions} onChange={updateQuestions} />
            <ScoreList scores={scores} />
          </div>
        </div>
      </main>
    </div>
  );
}

export default StudentRoom;
