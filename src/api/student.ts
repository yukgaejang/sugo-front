import { request, USE_MOCK, type ApiResponse } from "./client";
import * as mock from "./mock/studentMock";

// 학생 메인 화면용 API (할 일 / 내 방 목록 / 방 참여)
// USE_MOCK이면 mock/studentMock.ts의 더미 응답, 아니면 실제 서버 요청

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
 * GET /api/todos
 * Request : 없음
 * Response: ApiResponse<Todo[]>
 */
export const getTodos = () =>
  USE_MOCK ? mock.getTodos() : request<ApiResponse<Todo[]>>("GET", "/api/todos");

/**
 * 할 일 추가 (달력에서 선택한 날짜로)
 * POST /api/todos
 * Request : TodoBody { content, dueDate }
 * Response: ApiResponse<Todo>
 */
export const createTodo = (body: TodoBody) =>
  USE_MOCK ? mock.createTodo(body) : request<ApiResponse<Todo>>("POST", "/api/todos", body);

/**
 * 할 일 완료 체크 / 해제
 * PATCH /api/todos/{todoId}
 * Request : { done: boolean }
 * Response: ApiResponse<Todo>
 */
export const updateTodo = (todoId: number, done: boolean) =>
  USE_MOCK
    ? mock.updateTodo(todoId, done)
    : request<ApiResponse<Todo>>("PATCH", `/api/todos/${todoId}`, { done });

/**
 * 할 일 삭제
 * DELETE /api/todos/{todoId}
 * Request : 없음
 * Response: ApiResponse<null> (204 No Content여도 됨)
 */
export const deleteTodo = (todoId: number) =>
  USE_MOCK
    ? mock.deleteTodo(todoId)
    : request<ApiResponse<null>>("DELETE", `/api/todos/${todoId}`);

/* =========================
   내 방 목록 / 방 참여
========================= */

/**
 * 내가 참여한 방 목록
 * GET /api/students/me/rooms
 * Request : 없음
 * Response: ApiResponse<MyRoom[]>
 */
export const getMyRooms = () =>
  USE_MOCK ? mock.getMyRooms() : request<ApiResponse<MyRoom[]>>("GET", "/api/students/me/rooms");

/**
 * 초대 코드로 클래스 확인 (참여 전 미리보기, 선생님 화면과 같은 API)
 * GET /api/rooms/invite/{code}
 * Request : 없음 (code = 영문 대문자 + 숫자 6자리)
 * Response: ApiResponse<ClassInfo>  /  없는 코드면 실패 응답 (message: "클래스를 찾지 못했습니다")
 */
export const findClassByCode = (code: string) =>
  USE_MOCK
    ? mock.findClassByCode(code)
    : request<ApiResponse<ClassInfo>>("GET", `/api/rooms/invite/${code}`);

/**
 * 초대 코드로 방 참여 (학생 토큰이면 학생으로 참여)
 * POST /api/rooms/join
 * Request : { inviteCode: string }
 * Response: ApiResponse<MyRoom>  /  이미 참여했으면 실패 응답
 */
export const joinRoom = (inviteCode: string) =>
  USE_MOCK
    ? mock.joinRoom(inviteCode)
    : request<ApiResponse<MyRoom>>("POST", "/api/rooms/join", { inviteCode });
