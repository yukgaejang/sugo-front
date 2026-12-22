import { useEffect, useState } from "react";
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
import { isDefaultColor, loadRoomColors, saveRoomColors } from "../../utils/roomColor";
import "./studentMain.css";
import "./studentHome.css";

function StudentMain() {
  // 할 일 / 내 방 목록 불러오기 (달력과 할 일 목록이 같은 todos를 봄)
  const { data, error, reload, setData } = useApi(async () => {
    const [todoRes, roomRes] = await Promise.all([getTodos(), getMyRooms()]);
    return { todos: todoRes.data, rooms: roomRes.data };
  }, []);
  const [selectedDate, setSelectedDate] = useState(todayKey);

  // 방마다 학생이 고른 색 (방 카드에서 고름 → 달력 막대에도 같은 색, 이 브라우저에 저장)
  const [roomColors, setRoomColors] = useState(loadRoomColors);
  // - 기본 노란색을 고르면 그 방 값을 지워서 기본 상태로 되돌림 (되돌리기 버튼 대신)
  const changeRoomColor = (roomId: number, color: string) => {
    setRoomColors((prev) => {
      const next = { ...prev };
      if (isDefaultColor(color)) delete next[roomId];
      else next[roomId] = color;
      return next;
    });
  };
  // 저장은 바뀐 뒤 조금 있다가 한 번만 (색 고르는 창에서 끌면 onChange가 계속 불림)
  useEffect(() => {
    const timer = setTimeout(() => saveRoomColors(roomColors), 300);
    return () => clearTimeout(timer);
  }, [roomColors]);

  // 참여한 방들의 수행평가 마감 (할 일로 추가하지 않아도 달력에 보임)
  // - 화면은 할 일 / 방 목록만으로 먼저 띄우고, 마감은 따로 받아서 달력에 나중에 붙임
  // - 방 목록이 바뀌면(새 방 참여, 다시 시도) 다시 받음, 못 받아오면 달력에서만 빠짐
  const rooms = data?.rooms;
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  useEffect(() => {
    if (!rooms) return;
    let alive = true;
    getSchedules(rooms).then(
      (res) => alive && setSchedules(res.data),
      () => {}
    );
    return () => {
      alive = false;
    };
  }, [rooms]);

  if (!data) {
    return (
      <div className="student-page">
        <Header showName />
        <PageStatus error={error} onRetry={reload} />
      </div>
    );
  }

  const { todos } = data;

  // 마감 지났는데 안 냈으면 "마감"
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

  // 새 방에 참여하면 방 목록이 바뀌어서 그 방 마감도 달력에 붙음 (위 useEffect)
  const addRoom = (room: MyRoom) => {
    setData((prev) => ({ ...prev, rooms: [...prev.rooms, room] }));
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
              bar: true, // 점 대신 막대 (기본 노란색)
              color: roomColors[s.roomId], // 학생이 고른 색이 있으면 그 색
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
            selectedDate={selectedDate}
            onAdd={addTodo}
            onToggle={toggleTodo}
            onDelete={removeTodo}
          />
          <RoomList
            rooms={data.rooms}
            colors={roomColors}
            onColorChange={changeRoomColor}
            onJoined={addRoom}
          />
        </div>
      </main>
    </div>
  );
}

export default StudentMain;
