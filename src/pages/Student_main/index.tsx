import { useState } from "react";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import Calendar from "../../components/common/Calendar";
import TodoList from "./TodoList";
import RoomList from "./RoomList";
import {
  createTodo,
  deleteTodo,
  getMyRooms,
  getSchedules,
  getTodos,
  updateTodo,
  type MyRoom,
  type Schedule,
} from "../../api/student";
import { useApi } from "../../hooks/useApi";
import { isPastDue, toKey, todayKey } from "../../utils/date";
import "./studentMain.css";
import "./studentHome.css";

function StudentMain() {
  // 할 일 / 내 방 목록 불러오기 (달력과 할 일 목록이 같은 todos를 봄)
  // + 참여한 방들의 수행평가 마감 (할 일로 추가하지 않아도 달력에 보임, 못 받아오면 달력에서만 빠짐)
  const { data, error, reload, setData } = useApi(async () => {
    const [todoRes, { rooms, schedules }] = await Promise.all([
      getTodos(),
      getMyRooms().then(async (roomRes) => ({
        rooms: roomRes.data,
        schedules: await getSchedules(roomRes.data).then((res) => res.data, (): Schedule[] => []),
      })),
    ]);
    return { todos: todoRes.data, rooms, schedules };
  }, []);
  const [selectedDate, setSelectedDate] = useState(todayKey);

  if (!data) {
    return (
      <div className="student-page">
        <Header showName />
        <PageStatus error={error} onRetry={reload} />
      </div>
    );
  }

  const { todos, rooms, schedules } = data;

  // 방마다 다른 색 (방 목록 순서대로) / 마감 지났는데 안 냈으면 "마감"
  const toneOf = new Map(rooms.map((r, i) => [r.roomId, i]));
  const scheduleStatus = (s: Schedule) => (s.submitted ? "제출 완료" : isPastDue(s.dueAt) ? "마감" : "미제출");

  // 아래 함수들은 실패하면 에러를 그대로 throw → 각 컴포넌트에서 문구로 보여줌

  // 새 할 일은 달력에서 선택한 날짜의 일정으로 등록
  const addTodo = async (content: string) => {
    const res = await createTodo({ content, dueDate: selectedDate });
    setData((prev) => ({ ...prev, todos: [...prev.todos, res.data] }));
  };

  const toggleTodo = async (todoId: number, done: boolean) => {
    const res = await updateTodo(todoId, done);
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => (t.todoId === todoId ? res.data : t)),
    }));
  };

  const removeTodo = async (todoId: number) => {
    await deleteTodo(todoId);
    setData((prev) => ({ ...prev, todos: prev.todos.filter((t) => t.todoId !== todoId) }));
  };

  // 새 방에 참여하면 그 방 수행평가 마감도 달력에 (못 받아오면 새로고침 때 보임)
  const addRoom = (room: MyRoom) => {
    setData((prev) => ({ ...prev, rooms: [...prev.rooms, room] }));
    getSchedules([room]).then(
      (res) => setData((prev) => ({ ...prev, schedules: [...prev.schedules, ...res.data] })),
      () => {}
    );
  };

  return (
    <div className="student-page">
      {/* 선생님 메인처럼 오른쪽 위에 내 이름 */}
      <Header showName />

      <main className="student-main student-home fit-screen">
        <Calendar
          events={[
            ...schedules.map((s) => ({
              id: s.assessmentId,
              date: toKey(new Date(s.dueAt)),
              // 제목에 과목이 이미 있으면("사회 보고서") 과목을 또 붙이지 않음
              title: `${s.title.startsWith(s.subject) ? "" : `${s.subject} · `}${s.title} 마감`,
              tone: toneOf.get(s.roomId) ?? 0,
              href: `/student/room/${s.roomId}`,
              status: scheduleStatus(s),
            })),
            ...todos.map((t) => ({
              id: t.todoId,
              date: t.dueDate,
              title: t.content,
              done: t.done,
            })),
          ]}
          selected={selectedDate}
          onSelect={setSelectedDate}
        />

        <div className="student-side">
          <TodoList
            todos={todos}
            onAdd={addTodo}
            onToggle={toggleTodo}
            onDelete={removeTodo}
          />
          <RoomList rooms={rooms} onJoined={addRoom} />
        </div>
      </main>
    </div>
  );
}

export default StudentMain;
