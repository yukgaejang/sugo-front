import { MOCK_INVITE_CODE_LENGTH, SERVER_INVITE_CODE_LENGTH, USE_MOCK } from "./client";
import * as mock from "./mock/studentMock";
import * as server from "./studentServer";
import { findClassByCode as serverFindClassByCode, putClassroomColor } from "./serverCommon";
import { saveRoomColor } from "../utils/roomColor";

// 학생 메인 화면용 API (할 일 / 내 방 목록 / 방 참여)
// USE_MOCK이면 mock/studentMock.ts의 더미 응답,
// 아니면 studentServer.ts가 실제 서버에 요청하고 응답을 아래 타입 모양으로 바꿔서 돌려줌

/* =========================
   타입 (서버 응답의 data 모양)
   ※ 백엔드 명세가 확정되면 필드 이름을 여기서 맞춰주면 됨
========================= */

// 오늘의 할 일 (dueDate 날짜에 달력 점으로 표시됨)
export type Todo = {
  todoId: number;
  content: string;
  dueDate: string; // "YYYY-MM-DD"
  done: boolean;
};

export type TodoBody = {
  content: string;
  dueDate: string; // "YYYY-MM-DD"
};

// 메인 "수행평가 방 목록"에 보이는 방 요약
export type MyRoom = {
  roomId: number;
  subject: string;
  title: string; // "2학년 1반 수학"
  // 가장 가까운 진행중 수행평가 (없으면 null → "아직 등록된 과제가 없어요")
  nextAssessment: {
    assessmentId: number;
    title: string;
    dueAt: string; // ISO
    submitted: boolean; // 내가 제출했는지
  } | null;
  color: string | null; // 내가 고른 방 색 (#RRGGBB, null이면 기본 노랑)
};

// 메인 달력에 보이는 수행평가 마감 일정 (내가 참여한 방 전체)
export type Schedule = {
  assessmentId: number;
  roomId: number;
  subject: string;
  title: string;
  dueAt: string; // ISO
  submitted: boolean; // 내가 제출했는지
};

// 초대 코드로 찾은 클래스 정보
export type ClassInfo = {
  roomId: number;
  name: string; // "2학년 1반 수학"
  subject: string;
};

/* =========================
   할 일 (로그인한 사람 것)
========================= */

/**
 * 내 할 일 목록
 * 서버: GET /api/todos/calendar?year=&month= (지난 3달 ~ 다음 6달을 한 번에 받아서 합침)
 * Response: ApiResponse<Todo[]>
 */
export const getTodos = () => (USE_MOCK ? mock.getTodos() : server.getTodos());

/**
 * 할 일 추가 (달력에서 선택한 날짜로)
 * 서버: POST /api/todos  { title, dueDate: "YYYY-MM-DDT23:59:00" }
 * Response: ApiResponse<Todo>
 */
export const createTodo = (body: TodoBody) =>
  USE_MOCK ? mock.createTodo(body) : server.createTodo(body);

/**
 * 할 일 완료 체크 / 해제
 * 서버: PATCH /api/todos/{todoId}/completion  { completed }
 * Response: ApiResponse<Todo>
 */
export const updateTodo = (todoId: number, done: boolean) =>
  USE_MOCK ? mock.updateTodo(todoId, done) : server.updateTodo(todoId, done);

/**
 * 할 일 삭제
 * 서버: DELETE /api/todos/{todoId}
 * Response: ApiResponse<null>
 */
export const deleteTodo = (todoId: number) =>
  USE_MOCK ? mock.deleteTodo(todoId) : server.deleteTodo(todoId);

/* =========================
   내 방 목록 / 방 참여
========================= */

// 초대 코드 자리 수 - 학생 API가 더미인지 실제 서버인지에 따라 (선생님 쪽은 teacher.ts, TEACHER_USE_MOCK 기준)
export const INVITE_CODE_LENGTH = USE_MOCK ? MOCK_INVITE_CODE_LENGTH : SERVER_INVITE_CODE_LENGTH;

/**
 * 내가 참여한 방 목록
 * 서버: GET /api/classrooms/my + 방마다 GET /api/assessments/classroom/{id}/ongoing (가장 가까운 마감)
 *       + GET /api/submissions/my (제출 여부)
 * Response: ApiResponse<MyRoom[]>
 */
export const getMyRooms = () => (USE_MOCK ? mock.getMyRooms() : server.getMyRooms());

/**
 * 내 방 색 바꾸기 (나한테만 보임, 방 카드 색 동그라미 + 달력 막대)
 * 서버: PUT /api/classrooms/{classroomId}/color  { color: "#RRGGBB" | null }  null이면 기본 노랑으로
 */
export const updateRoomColor = (roomId: number, color: string | null): Promise<unknown> =>
  USE_MOCK ? saveRoomColor(roomId, color) : putClassroomColor(roomId, color);

/**
 * 내가 참여한 방들의 수행평가 마감 일정 (메인 달력에 막대로 표시, 할 일로 따로 추가하지 않아도 보임)
 * 서버: 방마다 GET /api/assessments/classroom/{id}?status=all + GET /api/submissions/my (제출 여부)
 *       - 방 하나를 못 받아와도 나머지 방 일정은 보여줌
 * Response: ApiResponse<Schedule[]> (마감 빠른 순)
 */
export const getSchedules = (rooms: MyRoom[]) =>
  USE_MOCK ? mock.getSchedules(rooms) : server.getSchedules(rooms);

/**
 * 초대 코드로 클래스 확인 (참여 전 미리보기, 선생님 화면과 같은 API)
 * 서버: GET /api/classrooms/preview?inviteCode=
 * Response: ApiResponse<ClassInfo>  /  없는 코드면 실패 응답
 */
export const findClassByCode = (code: string) =>
  USE_MOCK ? mock.findClassByCode(code) : serverFindClassByCode(code);

/**
 * 초대 코드로 방 참여 (학생 토큰이면 학생으로 참여)
 * 서버: POST /api/classrooms/join  { inviteCode }
 * Response: ApiResponse<MyRoom>  /  이미 참여했으면 실패 응답
 */
export const joinRoom = (inviteCode: string) =>
  USE_MOCK ? mock.joinRoom(inviteCode) : server.joinRoom(inviteCode);
