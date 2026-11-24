import { useState } from "react";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import Calendar from "../Student_main/Calendar";
import GradingQueue from "./GradingQueue";
import ClassList from "./ClassList";
import { getTeacherAssessments, getTeacherRooms, type TeacherRoom } from "../../api/teacher";
import { useApi } from "../../hooks/useApi";
import { toKey, todayKey } from "../../utils/date";
import "../Student_main/studentMain.css";
import "./teacherMain.css";

function TeacherMain() {
  // 내 클래스 / 담당 수행평가 불러오기
  const { data, error, reload, setData } = useApi(async () => {
    const [roomRes, assessmentRes] = await Promise.all([getTeacherRooms(), getTeacherAssessments()]);
    return { rooms: roomRes.data, assessments: assessmentRes.data };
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

  const { rooms, assessments } = data;

  // 방을 만들거나 참여하면 목록에 추가
  const addRoom = (room: TeacherRoom) => {
    setData((prev) => ({ ...prev, rooms: [...prev.rooms, room] }));
  };

  return (
    <div className="student-page">
      <Header showName />

      <main className="student-main teacher-main fit-screen">
        {/* 달력: 담당 수행평가의 마감일 */}
        <Calendar
          events={assessments.map((a) => ({
            id: a.assessmentId,
            date: toKey(new Date(a.dueAt)),
            title: `${a.className} ${a.subject} ${a.title} 마감`,
          }))}
          selected={selectedDate}
          onSelect={setSelectedDate}
        />

        <div className="student-side">
          <GradingQueue assessments={assessments} />
          <ClassList rooms={rooms} onAdded={addRoom} />
        </div>
      </main>
    </div>
  );
}

export default TeacherMain;
