import { request, type ApiResponse } from "./client";
import type { Assessment, MySubmission, RoomDetail, ScoreItem, SubmissionResult, SubmitBody } from "./room";
import { FILE_TOO_BIG_MESSAGE, MAX_SUBMIT_FILE_SIZE, MAX_SUBMIT_FILES, type UploadProgress } from "./room";
import type { MyRoom, Schedule, Todo, TodoBody } from "./student";
import {
  isSubmitted,
  mapData,
  splitClassroomName,
  toIso,
  toSubmissionTypes,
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
   - Q&A는 선생님 화면과 같은 serverCommon.ts 함수를 씀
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

// 선생님이 기각했고 아직 다시 안 냈으면 사유 + 다시 낼 수 있는 시한
const mineRejected = (subs: SubmissionMap, assessmentId: number) => {
  const mine = subs.get(assessmentId);
  if (!mine?.rejectReason || isSubmitted(mine) || !mine.resubmitDeadline) return null;
  return { reason: mine.rejectReason, until: toIso(mine.resubmitDeadline) };
};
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
    color: c.color ?? null,
  };
};

const fetchOngoing = (roomId: number) =>
  request<ApiResponse<ServerAssessment[]>>("GET", `/api/assessments/classroom/${roomId}/ongoing`);

// 방 목록을 받을 때 같이 받은 제출 내역 → 바로 뒤에 부르는 getSchedules(달력)가 다시 받지 않고 씀
// (방 목록은 메인에 들어올 때마다 새로 받으니, 잠깐 동안만 같이 쓰면 제출 상태가 낡지 않음)
const SUBS_REUSE_MS = 10_000;
let recentSubs: { at: number; subs: Promise<SubmissionMap> } | null = null;

export const getMyRooms = async (): Promise<ApiResponse<MyRoom[]>> => {
  const subsRequest = fetchMySubmissions();
  recentSubs = { at: Date.now(), subs: subsRequest };
  const [res, subs] = await Promise.all([
    request<ApiResponse<ServerClassroom[]>>("GET", "/api/classrooms/my"),
    subsRequest,
  ]);
  const ongoing = await Promise.all(res.data.map((c) => fetchOngoing(c.id)));
  return mapData(res, (list) => list.map((c, i) => toMyRoom(c, ongoing[i].data, subs)));
};

// 메인 달력용: 참여한 방들의 수행평가 전체 (방 하나가 실패해도 나머지는 보여줌, 제출 내역을 못 받으면 전부 미제출로)
export const getSchedules = async (rooms: MyRoom[]): Promise<ApiResponse<Schedule[]>> => {
  const [lists, subs] = await Promise.all([
    Promise.all(rooms.map((r) => fetchRoomAssessments(r.roomId).then((res) => res.data, () => []))),
    (recentSubs && Date.now() - recentSubs.at < SUBS_REUSE_MS ? recentSubs.subs : fetchMySubmissions()).catch(
      (): SubmissionMap => new Map()
    ),
  ]);
  const data = rooms
    .flatMap((r, i) =>
      lists[i].map((a) => ({
        assessmentId: a.id,
        roomId: r.roomId,
        subject: r.subject,
        title: a.title,
        dueAt: toIso(a.dueDate),
        submitted: isMineSubmitted(subs, a.id),
      }))
    )
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  return { success: true, code: "OK", message: "성공", data };
};

// 학생 토큰이면 학생으로 참여 (초대 코드 영문 대문자 + 숫자 6자리)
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
      submissionTypes: toSubmissionTypes(a),
      submitted: isMineSubmitted(subs, a.id),
      graded: isMineGraded(subs, a.id),
      rejected: mineRejected(subs, a.id),
    }))
  );
};

/* =========================
   제출 - 링크 + 파일
   1. 제출 취소(임시 저장) 뒤 서버에 남은 파일 중 학생이 뺀 것만 지움 (keepFileIds에 있는 건 다시 올리지 않고 그대로 냄)
   2. 파일 올리기: POST /api/submissions/my/{id}/files (multipart, files 필드) - 올리기만 하면 제출은 안 됨
   3. 제출: POST /api/submissions (채점 전이면 덮어씀, 채점이 끝났으면 서버가 400 → 서버 메시지가 화면에 표시됨)
========================= */

export const submitAssessment = async (
  assessmentId: number,
  body: SubmitBody,
  onProgress?: UploadProgress
): Promise<ApiResponse<SubmissionResult>> => {
  const files = body.files ?? [];
  const keep = new Set(body.keepFileIds ?? []);
  if (!body.paper && !body.link && files.length === 0 && keep.size === 0) throw new Error("링크나 파일을 제출하세요");
  if (files.length + keep.size > MAX_SUBMIT_FILES) throw new Error(`파일은 ${MAX_SUBMIT_FILES}개까지 낼 수 있어요`);
  if (files.some((f) => f.size > MAX_SUBMIT_FILE_SIZE)) throw new Error(FILE_TOO_BIG_MESSAGE);

  // 1. 남아 있는 파일 중 뺀 것 지우기 (제출한 적이 없으면 조회가 실패 → 지울 것 없음)
  const prev = await request<ApiResponse<ServerSubmission>>("GET", `/api/submissions/my/${assessmentId}`).catch(
    () => null
  );
  for (const f of (prev?.data.files ?? []).filter((x) => !keep.has(x.id))) {
    await request("DELETE", `/api/submissions/my/${assessmentId}/files/${f.id}`);
  }

  // 2. 새 파일 올리기 - 한 번에 하나씩
  //    여러 개를 한 요청에 담으면 약 100MB가 넘을 때 서버까지 가는 길에 연결이 끊김 (30MB × 5개 = 150MB)
  //    중간에 실패하면 먼저 올라간 파일은 임시로 남음
  //    - 바로 다시 제출하면: 1번에서 지우고 새로 올림
  //    - 나갔다가 다시 들어오면: 제출하기 칸에 "남은 파일"로 채워짐 (SubmitForm) → 빠진 것만 더 골라서 내면 됨
  for (const [i, f] of files.entries()) {
    onProgress?.(i, files.length);
    const form = new FormData();
    form.append("files", f);
    await request("POST", `/api/submissions/my/${assessmentId}/files`, form);
  }
  if (files.length > 0) onProgress?.(files.length, files.length);

  // 3. 제출 (파일만 낼 때는 링크 생략)
  const res = await request<ApiResponse<ServerSubmission>>("POST", "/api/submissions", {
    assessmentId,
    ...(body.link ? { linkUrl: body.link } : {}),
  });
  return mapData(res, (s) => ({ submissionId: s.id, submittedAt: toIso(s.submittedAt ?? s.updatedAt) }));
};

// 내가 제출한 내용 (파일은 이름 / 크기 / 번호만, 내려받기 주소는 누를 때 받음)
export const getMySubmission = async (assessmentId: number): Promise<ApiResponse<MySubmission>> => {
  const res = await request<ApiResponse<ServerSubmission>>("GET", `/api/submissions/my/${assessmentId}`);
  return mapData(res, (s) => ({
    link: s.linkUrl,
    files: (s.files ?? []).map((f) => ({ name: f.fileName, url: null, fileId: f.id, size: f.size })),
    submittedAt: toIso(s.submittedAt ?? s.updatedAt),
  }));
};

// 제출 취소: 서버가 내 제출을 임시 저장(DRAFT)으로 되돌림
// (링크 / 파일은 서버에 남아서 제출하기 칸에 다시 채워짐 → 그대로 다시 제출 가능, 선생님은 그동안 못 내려받음)
export const cancelSubmission = (assessmentId: number): Promise<ApiResponse<unknown>> =>
  request<ApiResponse<unknown>>("POST", `/api/submissions/my/${assessmentId}/cancel`);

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
