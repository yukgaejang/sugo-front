import { clearAuth, getToken } from "../utils/auth";

/* =========================================================
   API 공통 설정 — 백엔드 연동 시 여기만 확인하면 됨
   ---------------------------------------------------------
   1. BASE_URL : .env의 VITE_API_BASE_URL
      - 비워두면 같은 주소(/api/...)로 요청 → 개발 중에는 vite.config.ts의 proxy가 백엔드로 넘겨줌
   2. USE_MOCK : true면 api/mock/의 더미 데이터로 응답 (서버 없이 화면 확인)
      - 백엔드가 열리면 .env.local에 VITE_USE_MOCK=false
      - TEACHER_USE_MOCK : 선생님 화면 API만 따로 켜고 끄는 스위치 (기본값은 USE_MOCK을 따름)
        .env.local에 VITE_TEACHER_USE_MOCK=false → 선생님 화면만 실제 서버, 학생 화면은 그대로 더미
        (.env.local은 git에 올라가지 않아서 각자 컴퓨터에서만 적용됨)
   3. 각 API 함수(student.ts / room.ts / teacher.ts)의 Endpoint / Request / Response 주석을
      백엔드 명세와 비교해서 다르면 그 함수만 고치면 됨
   4. FILE_UPLOAD : 실제 서버에서 학생 파일 제출을 켤지 (더미 데이터는 항상 켜짐)
      - 백엔드 파일 저장소가 아직 설정 안 돼서 올리면 424 → 그동안은 파일 선택 칸을 숨기고 링크만 받음
      - 저장소가 설정되면 .env / 배포 환경변수에 VITE_FILE_UPLOAD=true
   ========================================================= */

export const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";
export const TEACHER_USE_MOCK =
  import.meta.env.VITE_TEACHER_USE_MOCK === undefined
    ? USE_MOCK
    : import.meta.env.VITE_TEACHER_USE_MOCK !== "false";
export const FILE_UPLOAD = USE_MOCK || import.meta.env.VITE_FILE_UPLOAD === "true";

// 초대 코드 자리 수 (방 참여 창은 다 입력하면 바로 방을 찾음)
// - 실제 서버: 숫자 4자리 / 더미 데이터(mock/db.ts): 영문 대문자 + 숫자 6자리
// - 화면에서 쓸 값은 student.ts / teacher.ts의 INVITE_CODE_LENGTH (각자 USE_MOCK / TEACHER_USE_MOCK 기준)
export const SERVER_INVITE_CODE_LENGTH = 4;
export const MOCK_INVITE_CODE_LENGTH = 6;

// 서버가 모든 응답에 공통으로 쓰는 모양
export type ApiResponse<T> = {
  success: boolean;
  code: string;
  message: string;
  data: T;
};

// 실패 응답 에러 (화면에 보여줄 서버 메시지 + HTTP 상태 코드 + 서버 오류 code)
// - 보통은 메시지만 쓰고, 429(사용 횟수 초과)처럼 상태별로 다르게 보여줄 때 status / code를 봄
export class ApiError extends Error {
  status: number;
  code: string; // 서버 응답의 code (예: "AI_RATE_LIMITED"), 없으면 ""
  constructor(message: string, status: number, code = "") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// 로그인이 풀렸을 때(401) 로그인 화면으로 보낼지 (로그인 / 회원가입 요청 자체는 제외)
const isAuthRequest = (path: string) => path.startsWith("/api/auth/");

// 응답이 서버 공통 모양 { success, code, message, data }으로 감싼 것인지
// (인증 API와 오류 응답은 이 모양으로 감싸서 주고, 학급 / 수행평가 / 제출 API는 data만 바로 줌)
// data만 주는 API가 우연히 success / data 키를 가진 객체를 돌려줘도 잘못 벗기지 않도록
// 네 키가 모두 있고 success는 boolean, code는 string일 때만 감싼 응답으로 봄
const isEnvelope = (json: unknown): json is ApiResponse<unknown> => {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return false;
  const obj = json as Record<string, unknown>;
  return (
    typeof obj.success === "boolean" &&
    typeof obj.code === "string" &&
    "message" in obj &&
    "data" in obj
  );
};

// 입력값 검증 실패 응답 { success: false, code: "VALIDATION_FAILED", data: { 칸 이름: 안내 } }에서 첫 안내를 꺼냄
const validationMessage = (json: unknown) => {
  if (!isEnvelope(json) || json.success || json.code !== "VALIDATION_FAILED") return null;
  const fields = json.data;
  if (typeof fields !== "object" || fields === null) return null;
  const first = Object.values(fields).find((v) => typeof v === "string" && v.trim() !== "");
  return typeof first === "string" ? first : null;
};

// 모든 API가 공통으로 쓰는 요청 함수 (R = 서버 응답 전체의 모양)
// - 로그인 때 저장한 토큰이 있으면 Authorization 헤더에 붙임
// - body가 FormData(파일 업로드)면 Content-Type은 브라우저가 정하도록 비워둠
// - signal을 주면 중간에 요청을 끊을 수 있음 (AbortController, 예: AI "그만 기다리기")
// - 실패하면 서버 메시지를 담은 Error를 throw → 화면에서는 utils/error.ts의 getErrorMessage로 표시
export async function request<R>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  signal?: AbortSignal
): Promise<R> {
  const headers: Record<string, string> = {};
  const isFormData = body instanceof FormData;

  if (body !== undefined && !isFormData) headers["Content-Type"] = "application/json";

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    signal,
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

  // 입력값 검증 실패(400)는 message가 "입력값 검증에 실패했습니다."뿐이라
  // data에 칸별로 온 안내({ content: "수행평가 내용은 10000자 이하여야 합니다" })를 대신 보여줌
  const fieldMessage = validationMessage(json);
  if (fieldMessage) throw new ApiError(fieldMessage, res.status, "VALIDATION_FAILED");

  if (!res.ok || (json && json.success === false)) {
    const errorMsg = json?.message || json?.data?.message || `요청 실패 (${res.status})`;
    throw new ApiError(errorMsg, res.status, typeof json?.code === "string" ? json.code : "");
  }

  // 본문이 없거나 data만 바로 온 성공 응답도 { success, data } 모양으로 맞춤
  // → 화면에서는 어떤 API든 res.data로 꺼내 쓰면 됨
  if (isEnvelope(json)) return json as R;
  return { success: true, code: String(res.status), message: "", data: json } as R;
}
