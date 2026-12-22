import { TEACHER_USE_MOCK } from "./client";
import type { TodoBody } from "./student";
import * as mock from "./mock/studentMock";
import * as server from "./studentServer";

/* =========================================================
   선생님 메인 "오늘의 할 일" (학생 할 일과 같은 /api/todos)
   ---------------------------------------------------------
   - 백엔드가 선생님도 할 일을 쓸 수 있게 바뀜 (백엔드 PR #68) → 학생과 같은 서버 API를 그대로 씀
   - 더미 / 실제 서버는 선생님 스위치(TEACHER_USE_MOCK)를 따름
   ========================================================= */

export const getTeacherTodos = () => (TEACHER_USE_MOCK ? mock.getTodos() : server.getTodos());

export const createTeacherTodo = (body: TodoBody) =>
  TEACHER_USE_MOCK ? mock.createTodo(body) : server.createTodo(body);

export const updateTeacherTodo = (todoId: number, done: boolean) =>
  TEACHER_USE_MOCK ? mock.updateTodo(todoId, done) : server.updateTodo(todoId, done);

export const deleteTeacherTodo = (todoId: number) =>
  TEACHER_USE_MOCK ? mock.deleteTodo(todoId) : server.deleteTodo(todoId);
