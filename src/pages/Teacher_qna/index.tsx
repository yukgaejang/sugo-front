import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import { getRoomQuestions, getTeacherRoom } from "../../api/teacher";
import { useApi } from "../../hooks/useApi";
import { isAnswered } from "../../utils/qna";
import QuestionList from "../Student_qna/QuestionList";
import QuestionDetailCard from "../Student_qna/QuestionDetailCard";
import "../Student_room/studentRoom.css";
import "../Student_room/studentRoomPage.css";
import "../Student_qna/studentQna.css";

/* =========================================================
   선생님 Q&A 페이지 (/teacher/room/:id/qna, 방의 Q&A 칸 "전체보기"로 들어옴)
   왼쪽: 질문 목록(탭) / 오른쪽: 고른 질문 + 답변 달기 / 내 답변 수정 / 질문·답변 삭제
   틀과 스타일은 학생 Q&A 페이지(Student_qna)와 같음
========================================================= */

function TeacherQna() {
  const roomId = Number(useParams().id);
  const location = useLocation();
  const navigate = useNavigate();

  const { data, error, reload, setData } = useApi(async () => {
    const [room, questions] = await Promise.all([getTeacherRoom(roomId), getRoomQuestions(roomId)]);
    return { title: room.data.title, questions: questions.data };
  }, [roomId]);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [clicks, setClicks] = useState(0); // 직접 눌렀을 때만 좁은 화면에서 오른쪽 칸으로 스크롤

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // "< 방 이름": 방에서 들어왔으면 뒤로가기, 주소로 바로 왔으면 방으로 바꿈 (학생 Q&A 페이지와 같음)
  const openedFromRoom = (location.state as { fromRoom?: boolean } | null)?.fromRoom === true;
  const backToRoom = () => {
    if (openedFromRoom) navigate(-1);
    else navigate(`/teacher/room/${roomId}`, { replace: true });
  };

  if (!data) {
    return (
      <div className="student-page">
        <Header homePath="/teacher" />
        <PageStatus error={error} onRetry={reload} homePath="/teacher" />
      </div>
    );
  }

  const { title, questions } = data;

  // 처음 / 보던 질문을 지운 뒤: 답변 대기 중인 최신 질문, 없으면 최신 질문
  // - 계산으로만 정함 (selectedId는 직접 누르거나 답변을 달았을 때만 저장)
  const picked = questions.find((q) => q.questionId === selectedId);
  const newest = [...questions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const selected = picked ?? newest.find((q) => !isAnswered(q)) ?? newest[0] ?? null;

  return (
    <div className="student-page">
      <Header homePath="/teacher" />
      <main className="room-page student-room fit-screen qna-page">
        <div className="room-title">
          <h1>Q&amp;A</h1>
          <p>
            <button type="button" className="detail-back" onClick={backToRoom}>
              &lt; {title}
            </button>
          </p>
        </div>

        <div className="room-layout qna-layout">
          <QuestionList
            questions={questions}
            selectedId={selected?.questionId ?? null}
            onSelect={(questionId) => {
              setSelectedId(questionId);
              setClicks((n) => n + 1);
            }}
            showAuthor
          />
          {selected ? (
            <QuestionDetailCard
              key={selected.questionId} // 다른 질문으로 바꾸면 쓰던 답변은 버림
              roomId={roomId}
              question={selected}
              teacher
              scrollSignal={clicks}
              onUpdate={(update) => {
                // 기본으로 열린 질문이면 고정 → 답변을 달아 "답변 완료"가 돼도 다른 질문으로 안 넘어감
                // (그 사이 다른 질문을 눌렀으면 그대로 둠)
                setSelectedId((prev) => prev ?? selected.questionId);
                setData((prev) => ({
                  ...prev,
                  questions: prev.questions.map((q) => (q.questionId === selected.questionId ? update(q) : q)),
                }));
              }}
              onDeleted={(questionId) => {
                setSelectedId(null);
                setData((prev) => ({ ...prev, questions: prev.questions.filter((q) => q.questionId !== questionId) }));
              }}
            />
          ) : (
            <section className="card qna-ask-card">
              <p className="qna-list-empty">학생이 질문을 올리면 여기에서 답변할 수 있어요</p>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default TeacherQna;
