// 백엔드 주소 (.env 파일의 VITE_API_BASE_URL). 프록시를 쓰면 비워둬도 됨
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

// 서버가 대부분의 응답에 공통으로 쓰는 모양
export type ApiResponse<T> = {
  success: boolean;
  code: string;
  message: string;
  data: T;
};

// 로그인 / 회원가입 완료 시 data 안에 담겨 오는 값
export type LoginData = {
  userId: number;
  email: string;
  name: string;
  role: string; // "STUDENT" 등
  token: string;
  message: string;
};

// 인증번호 발송 관련 API들이 주는 값
export type MessageData = {
  success: boolean;
  message: string;
  expiresInSeconds?: number; // 인증번호 유효시간(초)
};

// 모든 API가 공통으로 쓰는 요청 함수 (R = 서버 응답 전체의 모양)
async function request<R>(
  method: "GET" | "POST" | "PUT",
  path: string,
  body?: unknown
): Promise<R> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  // 실패해도 { success: false, message } 형태로 올 수 있어서 body를 먼저 읽음
  const json = await res.json().catch(() => null);
  if (!json) throw new Error("서버 응답을 읽을 수 없습니다");

  return json;
}

/* =========================
   로그인
========================= */

// POST /api/auth/login
export const login = (email: string, password: string) =>
  request<ApiResponse<LoginData>>("POST", "/api/auth/login", {
    email,
    password,
  });

/* =========================
   비밀번호 재설정
========================= */

// POST /api/auth/password/request : 인증번호 발송
export const requestPasswordReset = (email: string) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/password/request", {
    email,
  });

// POST /api/auth/password/verify : 인증번호 검증
export const verifyPasswordCode = (email: string, code: string) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/password/verify", {
    email,
    code,
  });

// PUT /api/auth/password/reset : 새 비밀번호로 변경
export const resetPassword = (email: string, newPassword: string) =>
  request<ApiResponse<MessageData>>("PUT", "/api/auth/password/reset", {
    email,
    newPassword,
  });

/* =========================
   회원가입
========================= */

export type SignupBody = {
  email: string;
  password: string;
  name: string;
  role: string; // "STUDENT" (선생님 값은 백엔드에 확인 필요)
};

// POST /api/auth/signup : 사용자 등록 + 인증번호 발송
export const signup = (body: SignupBody) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/signup", body);

// POST /api/auth/signup/resend-code : 인증번호 재발송 (3분에 한 번만 가능)
// 주의: 이 API는 응답이 data로 감싸져 있지 않고 바로 { success, message, expiresInSeconds }
export const resendSignupCode = (email: string) =>
  request<MessageData>("POST", "/api/auth/signup/resend-code", { email });

// POST /api/auth/signup/verify : 인증번호 검증 + 회원가입 완료 (토큰도 같이 줌)
export const verifySignup = (email: string, code: string) =>
  request<ApiResponse<LoginData>>("POST", "/api/auth/signup/verify", {
    email,
    code,
  });