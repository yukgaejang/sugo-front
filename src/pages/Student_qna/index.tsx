import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import { getAssessments, getQuestions, getRoom } from "../../api/room";
import { useApi } from "../../hooks/useApi";
import QuestionList from "./QuestionList";
import AskCard from "./AskCard";
import QuestionDetailCard from "./QuestionDetailCard";
import "../Student_room/studentRoom.css";
import "../Student_room/studentRoomPage.css";
import "./studentQna.css";

/* =========================================================
   학생 Q&A 페이지 (/student/room/:id/qna, 방의 Q&A 칸 "전체 보기"로 들어옴)
   위: "Q&A" + "< 방 이름" / 왼쪽: 질문 목록(탭) / 오른쪽: 새 질문 + AI에게 물어보기
========================================================= */

function StudentQna() {
  const roomId = Number(useParams().id);
  const location = useLocation();
  const navigate = useNavigate();

  const room = useApi(async () => (await getRoom(roomId)).data, [roomId]);
  // 질문 목록은 따로 불러옴 → 실패해도 오른쪽 새 질문 / AI는 그대로 씀
  const qna = useApi(async () => (await getQuestions(roomId)).data, [roomId]);
  // AI가 참고할 수행평가 고르기용 (실패하면 고르는 칸 없이 학급 전체로 물음)
  const assessments = useApi(async () => (await getAssessments(roomId)).data, [roomId]);
  // 방에서 보던 수행평가 (?assessment=id) → AI 질문의 기본 대상
  const [searchParams] = useSearchParams();
  const fromAssessment = Number(searchParams.get("assessment")) || null;

  // 왼쪽에서 누른 질문 → 오른쪽에 크게 (없어졌으면 다시 질문 쓰는 칸)
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = qna.data?.find((q) => q.questionId === selectedId) ?? null;

  // 비슷한 질문을 누르면 그 질문을 오른쪽에 열고 왼쪽 목록에서도 보이게 (같은 질문을 또 눌러도 다시 보이게 n을 늘림)
  const [focus, setFocus] = useState<{ questionId: number; n: number } | null>(null);
  const showQuestion = (questionId: number) => {
    setSelectedId(questionId);
    setFocus((prev) => ({ questionId, n: (prev?.n ?? 0) + 1 }));
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // "< 방 이름": 방에서 들어왔으면 뒤로가기(히스토리에 Q&A가 안 남음), 주소로 바로 왔으면 방으로 바꿈
  const openedFromRoom = (location.state as { fromRoom?: boolean } | null)?.fromRoom === true;
  const backToRoom = () => {
    if (openedFromRoom) navigate(-1);
    else navigate(`/student/room/${roomId}`, { replace: true });
  };

  if (!room.data) {
    return (
      <div className="student-page">
        <Header homePath="/student" />
        <PageStatus error={room.error} onRetry={room.reload} homePath="/student" />
      </div>
    );
  }

  return (
    <div className="student-page">
      <Header homePath="/student" />
      <main className="room-page student-room fit-screen qna-page">
        <div className="room-title">
          <h1>Q&amp;A</h1>
          <p>
            <button type="button" className="detail-back" onClick={backToRoom}>
              &lt; {room.data.title}
            </button>
          </p>
        </div>

        <div className="room-layout qna-layout">
          {qna.data ? (
            <QuestionList
              questions={qna.data}
              selectedId={selected?.questionId ?? null}
              onSelect={setSelectedId}
              focus={focus}
            />
          ) : (
            <section className="card qna-list-card">
              <h2 className="qna-card-title">질문</h2>
              <PageStatus error={qna.error && "질문 목록을 불러오지 못했어요"} onRetry={qna.reload} />
            </section>
          )}
          {selected && (
            <QuestionDetailCard
              key={selected.questionId} // 다른 질문으로 바꾸면 고치던 내용은 버림
              roomId={roomId}
              question={selected}
              onBack={() => setSelectedId(null)}
              onUpdate={(update) =>
                qna.setData((prev) => prev.map((q) => (q.questionId === selected.questionId ? update(q) : q)))
              }
              onDeleted={(questionId) => {
                setSelectedId(null);
                qna.setData((prev) => prev.filter((q) => q.questionId !== questionId));
              }}
            />
          )}
          {/* 질문을 보는 동안에도 숨겨만 둠 → 쓰던 질문 / AI 답변이 그대로 남음 */}
          <AskCard
            hidden={selected !== null}
            roomId={roomId}
            questions={qna.data ?? null}
            onAsked={(q) => qna.setData((prev) => [...prev, q])}
            onShowQuestion={showQuestion}
            assessments={assessments.data ?? []}
            initialAssessmentId={fromAssessment}
          />
        </div>
      </main>
    </div>
  );
}

export default StudentQna;
