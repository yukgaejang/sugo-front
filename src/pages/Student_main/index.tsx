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
  getTodos,
  updateTodo,
  type MyRoom,
} from "../../api/student";
import { useApi } from "../../hooks/useApi";
import { todayKey } from "../../utils/date";
import "./studentMain.css";
import "./studentHome.css";

function StudentMain() {
  // 할 일 / 내 방 목록 불러오기 (달력과 할 일 목록이 같은 todos를 봄)
  const { data, error, reload, setData } = useApi(async () => {
    const [todoRes, roomRes] = await Promise.all([getTodos(), getMyRooms()]);
    return { todos: todoRes.data, rooms: roomRes.data };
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

  const { todos, rooms } = data;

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

  const addRoom = (room: MyRoom) => {
    setData((prev) => ({ ...prev, rooms: [...prev.rooms, room] }));
  };

  return (
    <div className="student-page">
      {/* 선생님 메인처럼 오른쪽 위에 내 이름 */}
      <Header showName />

      <main className="student-main student-home fit-screen">
        <Calendar
          events={todos.map((t) => ({
            id: t.todoId,
            date: t.dueDate,
            title: t.content,
            done: t.done,
          }))}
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
