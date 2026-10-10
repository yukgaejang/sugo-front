// 백엔드 주소 (.env 파일의 VITE_API_BASE_URL). 프록시를 쓰면 비워둬도 됨
// 백엔드 클라우드타입 실제 주소를 직접 넣어 테스트
const BASE_URL = "https://port-0-sugo-back-mttuiuotecd2bf28.sel3.cloudtype.app";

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

  const json = await res.json().catch(() => null);
  if (!res.ok || (json && json.success === false)) {
    const errorMsg = json?.message || json?.data?.message || `요청 실패 (${res.status})`;
    throw new Error(errorMsg);
  }

  return json as R;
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
  role: string; // "STUDENT", "TEACHER"
  studentNum?: string; // 학번 필드 추가
};

// POST /api/auth/signup/send-code : 이메일 중복 체크 후 인증번호 6자리 발송
export const sendSignupCode = (email: string) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/signup/send-code", {
    email,
  });

// POST /api/auth/signup/resend-code : 인증번호 재발송 (3분에 한 번만 가능)
export const resendSignupCode = (email: string) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/signup/resend-code", {
    email,
  });

// POST /api/auth/signup/verify : 이메일 인증번호 6자리 검증
export const verifySignup = (email: string, code: string) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/signup/verify", {
    email,
    code,
  });

// POST /api/auth/signup : 최종 회원가입 완료 + JWT 발급
export const signup = (body: SignupBody) =>
  request<ApiResponse<LoginData>>("POST", "/api/auth/signup", body);