import { clearAuth, getToken } from "../utils/auth";

/* =========================================================
   API 공통 설정 — 백엔드 연동 시 여기만 확인하면 됨
   ---------------------------------------------------------
   1. BASE_URL : .env의 VITE_API_BASE_URL
      - 비워두면 같은 주소(/api/...)로 요청 → 개발 중에는 vite.config.ts의 proxy가 백엔드로 넘겨줌
   2. USE_MOCK : true면 api/mock/의 더미 데이터로 응답 (서버 없이 화면 확인)
      - 백엔드가 열리면 .env에 VITE_USE_MOCK=false
   3. 각 API 함수(student.ts / room.ts / teacher.ts)의 Endpoint / Request / Response 주석을
      백엔드 명세와 비교해서 다르면 그 함수만 고치면 됨
   ========================================================= */

export const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";

// 서버가 모든 응답에 공통으로 쓰는 모양
export type ApiResponse<T> = {
  success: boolean;
  code: string;
  message: string;
  data: T;
};

// 로그인이 풀렸을 때(401) 로그인 화면으로 보낼지 (로그인 / 회원가입 요청 자체는 제외)
const isAuthRequest = (path: string) => path.startsWith("/api/auth/");

// 모든 API가 공통으로 쓰는 요청 함수 (R = 서버 응답 전체의 모양)
// - 로그인 때 저장한 토큰이 있으면 Authorization 헤더에 붙임
// - body가 FormData(파일 업로드)면 Content-Type은 브라우저가 정하도록 비워둠
// - 실패하면 서버 메시지를 담은 Error를 throw → 화면에서는 utils/error.ts의 getErrorMessage로 표시
export async function request<R>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown
): Promise<R> {
  const headers: Record<string, string> = {};
  const isFormData = body instanceof FormData;

  if (body !== undefined && !isFormData) headers["Content-Type"] = "application/json";

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  // 204 No Content 등 본문이 없으면 null
  const json = await res.json().catch(() => null);

  // 토큰 만료 / 잘못된 토큰 → 로그인 정보 지우고 로그인 화면으로
  if (res.status === 401 && !isAuthRequest(path)) {
    clearAuth();
    window.location.replace("/login");
    throw new Error("로그인이 만료되었습니다. 다시 로그인해주세요");
  }

  if (!res.ok || (json && json.success === false)) {
    const errorMsg = json?.message || json?.data?.message || `요청 실패 (${res.status})`;
    throw new Error(errorMsg);
  }

  // 본문이 없는 성공 응답도 다른 응답과 같은 모양으로 맞춤
  return (json ?? { success: true, code: String(res.status), message: "", data: null }) as R;
}
