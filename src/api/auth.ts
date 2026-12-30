import { request, type ApiResponse } from "./client";

// ApiResponse는 기존처럼 auth에서도 가져다 쓸 수 있게 다시 내보냄
export type { ApiResponse };

// ※ 로그인 / 회원가입 / 비밀번호 재설정은 이미 실제 서버와 연동되어 있어서 USE_MOCK과 상관없이 항상 서버로 요청함

/* =========================
   타입
========================= */

// 로그인 / 회원가입 완료 시 data 안에 담겨 오는 값
export type LoginData = {
  userId: number;
  email: string;
  name: string;
  role: string; // "STUDENT" | "TEACHER"
  token: string; // JWT
  message: string;
};

// 인증번호 발송 관련 API들이 주는 값
export type MessageData = {
  success: boolean;
  message: string;
  expiresInSeconds?: number; // 인증번호 유효시간(초)
};

export type SignupBody = {
  email: string;
  password: string;
  name: string;
  role: string; // "STUDENT", "TEACHER"
  studentNum?: number; // 학생만
  teacherCode?: string; // 선생님만
};

/* =========================
   로그인
========================= */

/**
 * 로그인
 * POST /api/auth/login
 * Request : { email: string, password: string }
 * Response: ApiResponse<LoginData>
 */
export const login = (email: string, password: string) =>
  request<ApiResponse<LoginData>>("POST", "/api/auth/login", { email, password });

/* =========================
   비밀번호 재설정
========================= */

/**
 * 인증번호 발송
 * POST /api/auth/password/request
 * Request : { email: string }
 * Response: ApiResponse<MessageData>
 */
export const requestPasswordReset = (email: string) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/password/request", { email });

/**
 * 인증번호 검증
 * POST /api/auth/password/verify
 * Request : { email: string, code: string }
 * Response: ApiResponse<MessageData>
 */
export const verifyPasswordCode = (email: string, code: string) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/password/verify", { email, code });

/**
 * 새 비밀번호로 변경
 * PUT /api/auth/password/reset
 * Request : { email: string, newPassword: string }
 * Response: ApiResponse<MessageData>
 */
export const resetPassword = (email: string, newPassword: string) =>
  request<ApiResponse<MessageData>>("PUT", "/api/auth/password/reset", { email, newPassword });

/* =========================
   회원가입
========================= */

/**
 * 이메일 중복 체크 후 인증번호 6자리 발송
 * POST /api/auth/signup/send-code
 * Request : { email: string }
 * Response: ApiResponse<MessageData>
 */
export const sendSignupCode = (email: string) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/signup/send-code", { email });

/**
 * 인증번호 재발송 (3분에 한 번만 가능)
 * POST /api/auth/signup/resend-code
 * Request : { email: string }
 * Response: ApiResponse<MessageData>
 */
export const resendSignupCode = (email: string) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/signup/resend-code", { email });

/**
 * 이메일 인증번호 6자리 검증
 * POST /api/auth/signup/verify
 * Request : { email: string, code: string }
 * Response: ApiResponse<MessageData>
 */
export const verifySignup = (email: string, code: string) =>
  request<ApiResponse<MessageData>>("POST", "/api/auth/signup/verify", { email, code });

/**
 * 최종 회원가입 완료 + JWT 발급
 * POST /api/auth/signup
 * Request : SignupBody
 * Response: ApiResponse<LoginData>
 */
export const signup = (body: SignupBody) =>
  request<ApiResponse<LoginData>>("POST", "/api/auth/signup", body);
