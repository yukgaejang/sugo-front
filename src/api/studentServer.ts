import { request, type ApiResponse } from "./client";
import type { Assessment, MySubmission, RoomDetail, ScoreItem, SubmissionResult, SubmitBody } from "./room";
import type { MyRoom, Todo, TodoBody } from "./student";
import {
  isSubmitted,
  mapData,
  splitClassroomName,
  toIso,
  type ServerAssessment,
  type ServerClassroom,
  type ServerClassroomOverview,
  type ServerSubmission,
} from "./serverCommon";
import { toKey } from "../utils/date";

/* =========================================================
   학생 화면 API - 실제 서버 버전 (student.ts / room.ts에서 USE_MOCK이 false일 때 사용)

   백엔드 명세: {VITE_API_BASE_URL}/swagger-ui/index.html  (Sugo API v0.1.0)
   - 서버 응답을 화면이 쓰는 모양(Todo / MyRoom / Assessment 등)으로 바꿔서 돌려줌
     → 화면 코드는 목업일 때와 똑같이 res.data를 씀
   - 초대 코드 미리보기는 선생님 화면과 같은 serverCommon.ts 함수를 씀
   - Q&A는 백엔드 수정 중이라 아직 연동 전 (room.ts 참고)
========================================================= */

/* =========================
   서버 응답 모양 (명세 그대로)
========================= */

type ServerTodo = {
  id: number;
  userId: number;
  title: string;
  description: string | null;
  dueDate: string; // LocalDateTime
  completed: boolean;
  createdAt: string;
  updatedAt: string;
};

/* =========================
   공통 조회
========================= */

// 내 제출 내역 전체 → 수행평가 id별 (제출 여부 / 점수 확인용)
const fetchMySubmissions = async () => {
  const res = await request<ApiResponse<ServerSubmission[]>>("GET", "/api/submissions/my");
  return new Map(res.data.map((s) => [s.assessmentId, s]));
};

type SubmissionMap = Awaited<ReturnType<typeof fetchMySubmissions>>;

const isMineSubmitted = (subs: SubmissionMap, assessmentId: number) => {
  const mine = subs.get(assessmentId);
  return mine !== undefined && isSubmitted(mine);
};

const isMineGraded = (subs: SubmissionMap, assessmentId: number) =>
  isMineSubmitted(subs, assessmentId) && subs.get(assessmentId)?.score != null;
const fetchRoomAssessments = (roomId: number) =>
  request<ApiResponse<ServerAssessment[]>>("GET", `/api/assessments/classroom/${roomId}?status=all`);

const byDueDate = (a: ServerAssessment, b: ServerAssessment) =>
  new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();

/* =========================
   할 일
   서버는 월별 조회만 있음 → 달력에서 넘겨볼 만한 범위(지난 3달 ~ 다음 6달)를 한 번에 받아옴
========================= */

const TODO_MONTHS_BEFORE = 3;
const TODO_MONTHS_AFTER = 6;

const toTodo = (t: ServerTodo): Todo => ({
  todoId: t.id,
  content: t.title,
  dueDate: toKey(new Date(t.dueDate)),
  done: t.completed,
});

export const getTodos = async (): Promise<ApiResponse<Todo[]>> => {
  const now = new Date();
  const months = Array.from({ length: TODO_MONTHS_BEFORE + TODO_MONTHS_AFTER + 1 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - TODO_MONTHS_BEFORE + i, 1);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  });

  const results = await Promise.all(
    months.map(({ year, month }) =>
      request<ApiResponse<ServerTodo[]>>("GET", `/api/todos/calendar?year=${year}&month=${month}`)
    )
  );

  // 달 경계에서 겹쳐 올 수 있어서 id로 중복 제거
  const byId = new Map<number, ServerTodo>();
  results.forEach((res) => res.data.forEach((t) => byId.set(t.id, t)));

  return mapData(results[0], () =>
    [...byId.values()].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map(toTodo)
  );
};

// 달력에서 고른 날짜("YYYY-MM-DD")의 23:59 마감으로 등록
export const createTodo = async (body: TodoBody): Promise<ApiResponse<Todo>> => {
  const res = await request<ApiResponse<ServerTodo>>("POST", "/api/todos", {
    title: body.content,
    dueDate: `${body.dueDate}T23:59:00`,
  });
  return mapData(res, toTodo);
};

export const updateTodo = async (todoId: number, done: boolean): Promise<ApiResponse<Todo>> => {
  const res = await request<ApiResponse<ServerTodo>>("PATCH", `/api/todos/${todoId}/completion`, {
    completed: done,
  });
  return mapData(res, toTodo);
};

export const deleteTodo = (todoId: number) =>
  request<ApiResponse<null>>("DELETE", `/api/todos/${todoId}`);

/* =========================
   내 방 목록 / 방 참여
========================= */

// 방 + 진행중 수행평가 중 마감이 가장 가까운 것 → 메인 화면 방 카드
const toMyRoom = (c: ServerClassroom, ongoing: ServerAssessment[], subs: SubmissionMap): MyRoom => {
  const next = [...ongoing].sort(byDueDate)[0];
  return {
    roomId: c.id,
    subject: splitClassroomName(c.name).subject || c.name,
    title: c.name,
    nextAssessment: next
      ? {
          assessmentId: next.id,
          title: next.title,
          dueAt: toIso(next.dueDate),
          submitted: isMineSubmitted(subs, next.id),
        }
      : null,
  };
};

const fetchOngoing = (roomId: number) =>
  request<ApiResponse<ServerAssessment[]>>("GET", `/api/assessments/classroom/${roomId}/ongoing`);

export const getMyRooms = async (): Promise<ApiResponse<MyRoom[]>> => {
  const [res, subs] = await Promise.all([
    request<ApiResponse<ServerClassroom[]>>("GET", "/api/classrooms/my"),
    fetchMySubmissions(),
  ]);
  const ongoing = await Promise.all(res.data.map((c) => fetchOngoing(c.id)));
  return mapData(res, (list) => list.map((c, i) => toMyRoom(c, ongoing[i].data, subs)));
};

// 학생 토큰이면 학생으로 참여 (초대 코드 4자리 숫자)
export const joinRoom = async (inviteCode: string): Promise<ApiResponse<MyRoom>> => {
  const res = await request<ApiResponse<ServerClassroom>>("POST", "/api/classrooms/join", { inviteCode });
  // 참여는 이미 끝났으니 수행평가를 못 받아와도 방 카드는 보여줌 (막 참여해서 제출한 것도 없음)
  const ongoing = await fetchOngoing(res.data.id).then(
    (r) => r.data,
    () => []
  );
  return mapData(res, (c) => toMyRoom(c, ongoing, new Map()));
};

/* =========================
   방 정보 / 수행평가
========================= */

export const getRoom = async (roomId: number): Promise<ApiResponse<RoomDetail>> => {
  const res = await request<ApiResponse<ServerClassroomOverview>>("GET", `/api/classrooms/${roomId}/overview`);
  return mapData(res, ({ classroom: c }) => {
    const { className, subject } = splitClassroomName(c.name);
    return { roomId: c.id, subject, title: c.name, className };
  });
};

export const getAssessments = async (roomId: number): Promise<ApiResponse<Assessment[]>> => {
  const [res, subs] = await Promise.all([fetchRoomAssessments(roomId), fetchMySubmissions()]);
  return mapData(res, (list) =>
    list.map((a) => ({
      assessmentId: a.id,
      title: a.title,
      description: a.content ?? "",
      dueAt: toIso(a.dueDate),
      submitted: isMineSubmitted(subs, a.id),
      graded: isMineGraded(subs, a.id),
    }))
  );
};

/* =========================
   제출 - 서버는 링크(+메모)만 받음 (파일 업로드 없음)
   채점이 끝난 뒤 다시 제출하면 서버가 400으로 거절 → 서버 메시지가 그대로 화면에 표시됨
========================= */

export const submitAssessment = async (
  assessmentId: number,
  body: SubmitBody
): Promise<ApiResponse<SubmissionResult>> => {
  if (!body.link) throw new Error("링크를 입력해주세요 (파일 제출은 아직 지원하지 않아요)");

  const res = await request<ApiResponse<ServerSubmission>>("POST", "/api/submissions", {
    assessmentId,
    linkUrl: body.link,
  });
  return mapData(res, (s) => ({ submissionId: s.id, submittedAt: toIso(s.submittedAt ?? s.updatedAt) }));
};

// 내가 제출한 내용 (서버는 링크만 받음)
export const getMySubmission = async (assessmentId: number): Promise<ApiResponse<MySubmission>> => {
  const res = await request<ApiResponse<ServerSubmission>>("GET", `/api/submissions/my/${assessmentId}`);
  return mapData(res, (s) => ({
    link: s.linkUrl,
    fileName: null,
    fileUrl: null,
    submittedAt: toIso(s.submittedAt ?? s.updatedAt),
  }));
};

// 제출 취소: 이 수행평가의 내 제출 id를 찾아서 삭제
// ※ DELETE /api/submissions/{submissionId}는 백엔드에 요청 중 (생기기 전까지는 서버가 실패 응답)
export const cancelSubmission = async (assessmentId: number): Promise<ApiResponse<null>> => {
  const mine = await request<ApiResponse<ServerSubmission>>("GET", `/api/submissions/my/${assessmentId}`);
  try {
    return await request<ApiResponse<null>>("DELETE", `/api/submissions/${mine.data.id}`);
  } catch (e) {
    // 백엔드에 삭제 API가 아직 없을 때 나오는 영어 오류 대신 안내 문구
    if (e instanceof Error && /static resource|not found|not supported|method/i.test(e.message)) {
      throw new Error("제출 취소는 아직 준비 중이에요. 선생님께 문의해주세요.", { cause: e });
    }
    throw e;
  }
};

/* =========================
   점수 확인 - 내 제출 여부 / 점수: GET /api/submissions/my
========================= */

export const getScores = async (roomId: number): Promise<ApiResponse<ScoreItem[]>> => {
  const [res, subs] = await Promise.all([fetchRoomAssessments(roomId), fetchMySubmissions()]);
  return mapData(res, (list) =>
    [...list].sort(byDueDate).map((a) => ({
      assessmentId: a.id,
      title: a.title,
      submitted: isMineSubmitted(subs, a.id),
      score: subs.get(a.id)?.score ?? null,
    }))
  );
};
