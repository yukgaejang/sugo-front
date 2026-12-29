import { useState } from "react";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import Calendar from "../../components/common/Calendar";
import GradingQueue from "./GradingQueue";
import ClassList from "./ClassList";
import SidePager from "./SidePager";
import TodoList from "../Student_main/TodoList";
import { getTeacherAssessments, getTeacherRooms, updateTeacherRoomColor, type TeacherRoom } from "../../api/teacher";
import { createTeacherTodo, deleteTeacherTodo, getTeacherTodos, updateTeacherTodo } from "../../api/teacherTodo";
import { useApi } from "../../hooks/useApi";
import { useRoomColors } from "../../hooks/useRoomColors";
import { toKey, todayKey } from "../../utils/date";
import "../Student_main/studentMain.css"; // 할 일 목록 기본 모양 (학생 메인과 같은 컴포넌트)
import "./teacherMain.css";

function TeacherMain() {
  // 내 클래스 / 담당 수행평가 / 내 할 일 불러오기 (할 일을 못 받아도 나머지는 보여줌)
  const { data, error, reload, setData } = useApi(async () => {
    const [roomRes, assessmentRes, todos] = await Promise.all([
      getTeacherRooms(),
      getTeacherAssessments(),
      getTeacherTodos().then((res) => res.data, () => null), // 못 받으면 null → 할 일 칸에만 오류
    ]);
    return { rooms: roomRes.data, assessments: assessmentRes.data, todos };
  }, []);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  // 방마다 고른 색 (내 클래스 목록에서 고름 → 달력 마감 막대에도 같은 색, 학생 메인과 같은 방식)
  const [roomColors, changeRoomColor] = useRoomColors(data?.rooms, updateTeacherRoomColor);

  if (!data) {
    return (
      <div className="student-page">
        <Header showName />
        <PageStatus error={error} onRetry={reload} />
      </div>
    );
  }

  const { rooms, assessments } = data;
  const todos = data.todos ?? [];

  // 할 일만 다시 불러오기 (못 불러왔을 때 "다시 시도")
  const reloadTodos = () => {
    getTeacherTodos().then(
      (res) => setData((prev) => ({ ...prev, todos: res.data })),
      () => {},
    );
  };

  // 할 일 (학생 메인과 같음: 새 할 일은 달력에서 고른 날로, 실패하면 TodoList가 문구로 보여줌)
  const addTodo = async (content: string) => {
    const res = await createTeacherTodo({ content, dueDate: selectedDate });
    setData((prev) => ({ ...prev, todos: [...(prev.todos ?? []), res.data] }));
  };
  const toggleTodo = async (todoId: number, done: boolean) => {
    const res = await updateTeacherTodo(todoId, done);
    setData((prev) => ({ ...prev, todos: (prev.todos ?? []).map((t) => (t.todoId === todoId ? res.data : t)) }));
  };
  const removeTodo = async (todoId: number) => {
    await deleteTeacherTodo(todoId);
    setData((prev) => ({ ...prev, todos: (prev.todos ?? []).filter((t) => t.todoId !== todoId) }));
  };

  // 방을 만들거나 참여하면 목록에 추가
  const addRoom = (room: TeacherRoom) => {
    setData((prev) => ({ ...prev, rooms: [...prev.rooms, room] }));
  };

  return (
    <div className="student-page">
      <Header showName />

      <main className="student-main teacher-main fit-screen">
        {/* 달력: 담당 수행평가의 마감일 + 내 할 일 */}
        <Calendar
          events={[
            ...assessments.map((a) => ({
              id: a.assessmentId,
              date: toKey(new Date(a.dueAt)),
              title: `${a.className} ${a.subject} ${a.title} 마감`,
              chip: a.title, // 날짜 칸 칩에는 수행평가 이름만 (반은 칩 색으로)
              bar: true, // 수행평가 마감 칩 (기본 노란색)
              color: roomColors[a.roomId], // 고른 색이 있으면 그 색
              href: `/teacher/room/${a.roomId}`,
            })),
            ...todos.map((t) => ({ id: t.todoId, date: t.dueDate, title: t.content, done: t.done })),
          ]}
          selected={selectedDate}
          onSelect={setSelectedDate}
        />

        <div className="student-side">
          {/* 채점 대기 / 오늘의 할 일을 한 카드에서 옆으로 넘겨 봄 */}
          <SidePager
            storageKey="sugo-teacher-side-page"
            pages={[
              {
                key: "grading",
                label: "채점 대기",
                content: <GradingQueue assessments={assessments} className="grading-card pager-content" />,
              },
              {
                key: "todo",
                label: "오늘의 할 일",
                content: (
                  <TodoList
                    todos={todos}
                    selectedDate={selectedDate}
                    onAdd={addTodo}
                    onToggle={toggleTodo}
                    onDelete={removeTodo}
                    className="todo-card pager-content"
                    loadError={data.todos ? undefined : "할 일을 불러오지 못했어요"}
                    onRetry={reloadTodos}
                  />
                ),
              },
            ]}
          />
          <ClassList
            rooms={rooms}
            assessments={assessments}
            colors={roomColors}
            onColorChange={changeRoomColor}
            onAdded={addRoom}
          />
        </div>
      </main>
    </div>
  );
}

export default TeacherMain;
