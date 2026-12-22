import type { ApiResponse } from "./client";
import type { Todo, TodoBody } from "./student";
import * as server from "./studentServer";
import { getUser } from "../utils/auth";

/* =========================================================
   선생님 메인 "오늘의 할 일" (학생 할 일과 같은 모양)
   ---------------------------------------------------------
   ⚠️ 지금 백엔드 /api/todos는 학생만 쓸 수 있음 (선생님은 400 "학생만 할 일을 사용할 수 있습니다.")
   → 그동안은 이 브라우저(localStorage)에 저장 (다른 컴퓨터 / 브라우저에서는 안 보임)
   → 백엔드가 선생님도 허용하면 .env / 배포 환경변수에 VITE_TEACHER_TODO_SERVER=true
     (학생과 같은 /api/todos를 그대로 씀, 이 파일 말고는 고칠 곳 없음)
   ========================================================= */

export const TEACHER_TODO_SERVER = import.meta.env.VITE_TEACHER_TODO_SERVER === "true";

const ok = <T,>(data: T): ApiResponse<T> => ({ success: true, code: "OK", message: "", data });

// 로그인한 선생님마다 따로 저장
const storageKey = () => `sugo-teacher-todos-${getUser()?.userId ?? "guest"}`;

const load = (): Todo[] => {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey()) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const save = (list: Todo[]) => localStorage.setItem(storageKey(), JSON.stringify(list));

export const getTeacherTodos = async (): Promise<ApiResponse<Todo[]>> =>
  TEACHER_TODO_SERVER ? server.getTodos() : ok(load());

export const createTeacherTodo = async (body: TodoBody): Promise<ApiResponse<Todo>> => {
  if (TEACHER_TODO_SERVER) return server.createTodo(body);
  const list = load();
  const todo: Todo = { todoId: Math.max(0, ...list.map((t) => t.todoId)) + 1, content: body.content, dueDate: body.dueDate, done: false };
  save([...list, todo]);
  return ok(todo);
};

export const updateTeacherTodo = async (todoId: number, done: boolean): Promise<ApiResponse<Todo>> => {
  if (TEACHER_TODO_SERVER) return server.updateTodo(todoId, done);
  const list = load();
  const target = list.find((t) => t.todoId === todoId);
  if (!target) throw new Error("할 일을 찾을 수 없어요");
  const next = { ...target, done };
  save(list.map((t) => (t.todoId === todoId ? next : t)));
  return ok(next);
};

export const deleteTeacherTodo = async (todoId: number): Promise<ApiResponse<null>> => {
  if (TEACHER_TODO_SERVER) {
    await server.deleteTodo(todoId);
    return ok(null);
  }
  save(load().filter((t) => t.todoId !== todoId));
  return ok(null);
};
