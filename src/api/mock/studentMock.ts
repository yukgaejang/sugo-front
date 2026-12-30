import type { ClassInfo, MyRoom, Schedule, Todo, TodoBody } from "../student";
import { loadRoomColors } from "../../utils/roomColor";
import {
  db,
  fail,
  findRoom,
  isOpen,
  loginRequired,
  me,
  nextId,
  ok,
  roomTitle,
  type DbRoom,
  type DbTodo,
} from "./db";

// student.ts의 API 함수들과 같은 이름 / 같은 응답 모양의 더미 버전

const toTodo = ({ todoId, content, dueDate, done }: DbTodo): Todo => ({ todoId, content, dueDate, done });

/* =========================
   할 일 (로그인한 사람 것만)
========================= */

export const getTodos = () => {
  const user = me();
  if (!user) return loginRequired();
  return ok(db.todos.filter((t) => t.userId === user.userId).map(toTodo));
};

export const createTodo = (body: TodoBody) => {
  const user = me();
  if (!user) return loginRequired();

  const todo: DbTodo = { todoId: nextId(), userId: user.userId, ...body, done: false };
  db.todos = [...db.todos, todo];
  return ok(toTodo(todo));
};

export const updateTodo = (todoId: number, done: boolean) => {
  const user = me();
  if (!user) return loginRequired();

  const todo = db.todos.find((t) => t.todoId === todoId && t.userId === user.userId);
  if (!todo) return fail("존재하지 않는 할 일입니다");
  todo.done = done;
  return ok(toTodo(todo));
};

export const deleteTodo = (todoId: number) => {
  const user = me();
  if (!user) return loginRequired();

  db.todos = db.todos.filter((t) => !(t.todoId === todoId && t.userId === user.userId));
  return ok(null);
};

/* =========================
   내 방 목록 / 방 참여
========================= */

// 방 하나를 목록용 요약으로 (가장 가까운, 아직 마감 안 된 수행평가 하나 + 내가 제출했는지)
const toMyRoom = (room: DbRoom, studentId: number): MyRoom => {
  const next = db.assessments
    .filter((a) => a.roomId === room.roomId && isOpen(a.dueAt))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];

  return {
    roomId: room.roomId,
    subject: room.subject,
    title: roomTitle(room),
    nextAssessment: next
      ? {
          assessmentId: next.assessmentId,
          title: next.title,
          dueAt: next.dueAt,
          submitted: db.submissions.some(
            (s) => s.assessmentId === next.assessmentId && s.studentId === studentId
          ),
        }
      : null,
    color: loadRoomColors()[room.roomId] ?? null, // 더미는 이 브라우저에 저장
  };
};

export const getMyRooms = () => {
  const user = me();
  if (!user) return loginRequired();

  return ok(
    db.rooms.filter((r) => r.studentIds.includes(user.userId)).map((r) => toMyRoom(r, user.userId))
  );
};

// 메인 달력용: 참여한 방들의 수행평가 전체 (마감 지난 것도 포함, 마감 빠른 순)
export const getSchedules = (rooms: MyRoom[]) => {
  const user = me();
  if (!user) return loginRequired();

  return ok<Schedule[]>(
    rooms
      .flatMap((r) =>
        db.assessments
          .filter((a) => a.roomId === r.roomId)
          .map((a) => ({
            assessmentId: a.assessmentId,
            roomId: r.roomId,
            subject: r.subject,
            title: a.title,
            dueAt: a.dueAt,
            submitted: db.submissions.some((s) => s.assessmentId === a.assessmentId && s.studentId === user.userId),
          }))
      )
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
  );
};

// 선생님이 만든 방의 초대 코드로 찾기
export const findClassByCode = (code: string) => {
  const room = db.rooms.find((r) => r.inviteCode === code);
  if (!room) return fail("클래스를 찾지 못했습니다");
  return ok<ClassInfo>({ roomId: room.roomId, name: roomTitle(room), subject: room.subject });
};

export const joinRoom = (code: string) => {
  const user = me();
  if (!user) return loginRequired();

  const room = db.rooms.find((r) => r.inviteCode === code);
  if (!room) return fail("클래스를 찾지 못했습니다");
  if (room.studentIds.includes(user.userId)) return fail("이미 참여한 방입니다");

  room.studentIds = [...room.studentIds, user.userId];
  return ok(toMyRoom(findRoom(room.roomId)!, user.userId));
};
