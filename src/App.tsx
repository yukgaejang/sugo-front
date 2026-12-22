import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login";
import Signup from "./pages/Sign_up";
import ResetPassword from "./pages/Reset_password";
import StudentMain from "./pages/Student_main";
import StudentRoom from "./pages/Student_room";
import StudentQna from "./pages/Student_qna";
import TeacherMain from "./pages/Teacher_main";
import TeacherRoom from "./pages/Teacher_room";
import TeacherQna from "./pages/Teacher_qna";
import AssessmentForm from "./pages/Assessment_form";
import Grading from "./pages/Grading";
import Notifications from "./pages/Notifications";
import RequireRole from "./components/common/RequireRole";
import { getUser, homePathFor } from "./utils/auth";

// "/" 로 들어오면 로그인 상태에 맞는 첫 화면으로
function Home() {
  const user = getUser();
  return <Navigate to={user ? homePathFor(user.role) : "/login"} replace />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* 학생 전용 */}
        <Route element={<RequireRole role="STUDENT" />}>
          <Route path="/student" element={<StudentMain />} />
          <Route path="/student/room/:id" element={<StudentRoom />} />
          <Route path="/student/room/:id/qna" element={<StudentQna />} />
          <Route path="/student/notifications" element={<Notifications />} />
        </Route>

        {/* 선생님 전용 */}
        <Route element={<RequireRole role="TEACHER" />}>
          <Route path="/teacher" element={<TeacherMain />} />
          <Route path="/teacher/room/:id" element={<TeacherRoom />} />
          <Route path="/teacher/room/:id/qna" element={<TeacherQna />} />
          <Route path="/teacher/room/:id/assessments/new" element={<AssessmentForm />} />
          <Route path="/teacher/assessments/:assessmentId/edit" element={<AssessmentForm />} />
          <Route path="/teacher/assessments/:assessmentId/grade" element={<Grading />} />
          <Route path="/teacher/notifications" element={<Notifications />} />
        </Route>

        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
