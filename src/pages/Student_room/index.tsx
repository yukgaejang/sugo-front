import { useCallback, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import AssessmentList from "./AssessmentList";
import AssessmentDetail from "./AssessmentDetail";
import SubmitForm from "./SubmitForm";
import QnA from "../../components/common/QnA";
import ScoreList from "./ScoreList";
import {
  getAssessments,
  getQuestions,
  getRoom,
  getScores,
  openUntil,
  type Assessment,
} from "../../api/room";
import { useApi } from "../../hooks/useApi";
import { useNow } from "../../hooks/useNow";
import { isPastDue } from "../../utils/date";
import "./studentRoom.css";
import "./studentRoomPage.css";

function StudentRoom() {
  const roomId = Number(useParams().id);

  useNow(); // 화면을 열어둔 채 마감 시각이 지나면 "마감" / 제출 막기로 바뀌게 다시 그림

  // 방 정보 / 수행평가 / 점수를 한 번에 불러옴 (방이 바뀌면 다시)
  const { data, error, reload, setData } = useApi(async () => {
    const [room, assessments, scores] = await Promise.all([
      getRoom(roomId),
      getAssessments(roomId),
      getScores(roomId),
    ]);
    return {
      room: room.data,
      assessments: assessments.data,
      scores: scores.data,
    };
  }, [roomId]);

  // Q&A는 따로 불러옴 → 실패해도 Q&A 칸에만 에러를 보여주고 나머지(수행평가 / 제출 / 점수)는 그대로 씀
  const qna = useApi(async () => (await getQuestions(roomId)).data, [roomId]);

  // 보고 있는 제출 대상 (처음엔 비어 있다가 아래에서 기본 수행평가로 채움 / 이 방에 없는 id여도 다시 채움)
  const [pickedId, setPickedId] = useState<number | null>(null);
  // "더보기"로 연 수행평가 전체 페이지 (?assessment=id → 브라우저 뒤로가기로도 방으로 돌아옴)
  const [searchParams, setSearchParams] = useSearchParams();
  const detailId = Number(searchParams.get("assessment"));
  const location = useLocation();
  const navigate = useNavigate();
  // 닫기: 방에서 "더보기"로 열었으면 뒤로가기(히스토리에 전체 페이지가 안 남음),
  //       주소로 바로 들어왔으면 주소만 바꿈(replace) → 브라우저 뒤로가기로 전체 페이지가 다시 열리지 않음
  const openedFromRoom = (location.state as { fromRoom?: boolean } | null)?.fromRoom === true;
  const closeDetail = useCallback(() => {
    if (openedFromRoom) navigate(-1);
    else setSearchParams({}, { replace: true });
  }, [openedFromRoom, navigate, setSearchParams]);

  if (!data) {
    return (
      <div className="student-page">
        <Header homePath="/student" />
        <PageStatus error={error} onRetry={reload} homePath="/student" />
      </div>
    );
  }

  const { room, assessments, scores } = data;
  // 기각돼서 시한이 늘었으면 그 시한까지 진행중
  const isOpen = (a: Assessment) => !isPastDue(openUntil(a));
  const openCount = assessments.filter(isOpen).length;

  // 보이는 수행평가 = 제출 대상 (처음엔 첫 진행중, 없으면 맨 앞 / 마감된 것은 제출하기 칸이 회색으로 막힘)
  const picked = assessments.find((a) => a.assessmentId === pickedId);
  const selected = picked ?? assessments.find(isOpen) ?? assessments[0] ?? null;
  // 기본으로 정해진 수행평가를 기억 → 열어둔 채 마감 시각이 지나도 다음 수행평가로 넘어가지 않고
  // "마감"으로 회색 처리된 채 남음 (넘어가면 SubmitForm이 key로 다시 만들어져 쓰던 링크 / 파일이 사라짐)
  // - 훅이 아니라 렌더 중에 맞춤 (위의 if (!data) return 뒤라 useEffect를 못 씀) → 바로 한 번 더 그림
  if (!picked && selected) setPickedId(selected.assessmentId);

  // 제출이 끝나면 화면에서도 제출 완료로 바꾸고, 점수 확인(미제출 → 채점 전)은 서버에서 다시 받아옴
  const markSubmitted = async (assessmentId: number) => {
    setData((prev) => ({
      ...prev,
      assessments: prev.assessments.map((a) =>
        // 다시 내면 서버도 기각 사유 / 시한을 지움 → 그 뒤엔 원래 마감까지만 (마감이 지났으면 잠겨서 제출 취소도 안 보임)
        a.assessmentId === assessmentId ? { ...a, submitted: true, rejected: null } : a
      ),
    }));

    try {
      const res = await getScores(roomId);
      setData((prev) => ({ ...prev, scores: res.data }));
    } catch {
      // 점수 목록만 못 받은 경우 - 다음에 방에 들어올 때 다시 불러옴
    }
  };

  // 제출 취소 후: 화면에서 미제출로 바꾸고 점수 확인도 다시 받아옴
  const markCancelled = async (assessmentId: number) => {
    setData((prev) => ({
      ...prev,
      assessments: prev.assessments.map((a) =>
        a.assessmentId === assessmentId ? { ...a, submitted: false, graded: false } : a
      ),
    }));

    try {
      const res = await getScores(roomId);
      setData((prev) => ({ ...prev, scores: res.data }));
    } catch {
      // 점수 목록만 못 받은 경우 - 다음에 방에 들어올 때 다시 불러옴
    }
  };

  // 수행평가 전체 페이지: 왼쪽 전체 설명 / 오른쪽 제출하기
  const detail = assessments.find((a) => a.assessmentId === detailId);
  if (detail) {
    return (
      <div className="student-page">
        <Header homePath="/student" />
        <AssessmentDetail target={detail} roomTitle={room.title} onClose={closeDetail}>
          <SubmitForm
            key={detail.assessmentId}
            target={detail}
            onSubmitted={markSubmitted}
            onCancelled={markCancelled}
            variant="side"
          />
        </AssessmentDetail>
      </div>
    );
  }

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
              onOpenDetail={(id) => {
                setPickedId(id); // 돌아오면 같은 수행평가가 보이게
                setSearchParams({ assessment: String(id) }, { state: { fromRoom: true } });
              }}
            />
            {/* key: 다른 수행평가로 넘기면 고른 링크 / 파일을 비움 (넘긴 수행평가에 잘못 제출되지 않게) */}
            <SubmitForm
              key={selected?.assessmentId}
              target={selected}
              onSubmitted={markSubmitted}
              onCancelled={markCancelled}
            />
          </div>

          <div className="room-column">
            {qna.data ? (
              <QnA
                roomId={roomId}
                questions={qna.data}
                onChange={qna.setData}
                // 지금 보고 있는 수행평가를 넘김 → Q&A 페이지의 AI 질문이 그 수행평가를 기본으로 참고
                moreTo={`/student/room/${roomId}/qna${selected ? `?assessment=${selected.assessmentId}` : ""}`}
              />
            ) : (
              // Q&A만 불러오는 중 / 불러오지 못했을 때 (다시 시도는 Q&A만 다시 요청)
              <section className="card qna-card">
                <h2 className="card-title qna-title">Q&amp;A</h2>
                <PageStatus error={qna.error && "Q&A를 불러오지 못했어요"} onRetry={qna.reload} />
              </section>
            )}
            <ScoreList scores={scores} />
          </div>
        </div>
      </main>
    </div>
  );
}

export default StudentRoom;
