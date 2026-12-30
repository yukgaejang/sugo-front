// 로그인 정보(토큰 + 사용자) 저장 / 조회 / 삭제는 모두 여기서만 함
// (localStorage 키를 바꾸거나 쿠키로 옮길 때 이 파일만 고치면 됨)

const TOKEN_KEY = "token";
const USER_KEY = "user";

export type Role = "STUDENT" | "TEACHER";

export type StoredUser = {
  userId: number;
  email: string;
  name: string;
  role: Role | null; // 알 수 없는 값이면 null
};

// 서버가 "ROLE_STUDENT", "student" 처럼 줘도 "STUDENT" / "TEACHER"로 맞춤
export const normalizeRole = (role: unknown): Role | null => {
  const value = String(role ?? "").toUpperCase().replace(/^ROLE_/, "");
  return value === "STUDENT" || value === "TEACHER" ? value : null;
};

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const getUser = (): StoredUser | null => {
  if (!getToken()) return null;
  try {
    const user = JSON.parse(localStorage.getItem(USER_KEY) ?? "null");
    if (!user) return null;
    return { ...user, role: normalizeRole(user.role) };
  } catch {
    return null;
  }
};

// 로그인 / 회원가입 응답(LoginData)을 받아 저장
export const saveAuth = (data: {
  token: string;
  userId: number;
  email: string;
  name: string;
  role: string;
}) => {
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(
    USER_KEY,
    JSON.stringify({ userId: data.userId, email: data.email, name: data.name, role: data.role })
  );
};

/* =========================
   ⚠️ 개발용 게스트 로그인 (components/common/RequireRole.tsx에서만 사용)
   npm run dev + 더미 API(USE_MOCK)일 때, 로그인 없이 주소로 바로 들어가면
   그 페이지 역할의 게스트로 자동 로그인 → 실제 서버 / 배포 빌드에서는 동작하지 않음
========================= */

const DEV_GUEST_PREFIX = "dev-guest-";

const DEV_GUESTS: Record<Role, { userId: number; name: string }> = {
  STUDENT: { userId: -1, name: "개발용 학생" },
  TEACHER: { userId: -2, name: "개발용" }, // 화면에는 "개발용 선생님"으로 표시
};

export const isDevGuest = () => getToken()?.startsWith(DEV_GUEST_PREFIX) ?? false;

export const saveDevGuest = (role: Role) =>
  saveAuth({
    token: `${DEV_GUEST_PREFIX}${role.toLowerCase()}`,
    email: `${role.toLowerCase()}@dev.local`,
    role,
    ...DEV_GUESTS[role],
  });

export const clearAuth = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

// 역할별 메인 페이지 (역할을 모르면 로그인 화면)
export const homePathFor = (role: unknown) => {
  const normalized = normalizeRole(role);
  if (normalized === "TEACHER") return "/teacher";
  if (normalized === "STUDENT") return "/student";
  return "/login";
};

// 로그인 / 회원가입 / 비밀번호 찾기 입력칸: 공백(띄어쓰기, 탭 등)은 쓸 수 없음
export const SPACE_ERROR = "공백은 사용할 수 없습니다";
export const hasSpace = (value: string) => /\s/.test(value);
