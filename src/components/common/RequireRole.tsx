import { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { TEACHER_USE_MOCK, USE_MOCK } from "../../api/client";
import { clearAuth, getUser, homePathFor, saveDevGuest, type Role } from "../../utils/auth";

// ⚠️ 개발 중(npm run dev) + 더미 API일 때는 로그인 / 권한 제한을 풀어줌
// → 주소창에 /student, /teacher/room/1 등을 바로 쳐도 그 역할의 게스트로 열림
// (배포 빌드나 그 역할의 API가 실제 서버일 때는 아래 원래 권한 체크가 그대로 동작
//  → 선생님 API만 실제 서버로 켜면(VITE_TEACHER_USE_MOCK=false) 선생님 화면은 실제 로그인이 필요)
const isDevBypass = (role: Role) =>
  import.meta.env.DEV && (role === "TEACHER" ? TEACHER_USE_MOCK : USE_MOCK);

type Props = {
  role: Role;
};

// 로그인 안 했으면 로그인 화면으로, 다른 역할이면 자기 메인으로 돌려보냄
// (선생님 화면은 선생님으로 가입한 사람만, 학생 화면은 학생만 볼 수 있음)
function RequireRole({ role }: Props) {
  let user = getUser();

  // 개발 모드: 로그인이 없거나 역할이 다르면 이 페이지 역할의 게스트로 바로 로그인
  // (자식 페이지가 데이터를 불러오기 전에 저장돼야 해서 렌더 중에 처리 - 같은 값이라 여러 번 불려도 안전)
  if (isDevBypass(role) && user?.role !== role) {
    saveDevGuest(role);
    user = getUser();
  }

  const unknownRole = user !== null && user.role === null;

  // 역할 값을 알 수 없는 로그인 정보는 지움 (로그인 화면 ↔ 메인 사이를 계속 오가지 않도록)
  useEffect(() => {
    if (unknownRole) {
      console.warn("[RequireRole] 알 수 없는 역할 값이라 로그아웃합니다");
      clearAuth();
    }
  }, [unknownRole]);

  if (!user || unknownRole) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homePathFor(user.role)} replace />;

  return <Outlet />;
}

export default RequireRole;
