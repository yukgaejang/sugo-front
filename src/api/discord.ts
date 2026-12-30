import { request, TEACHER_USE_MOCK, USE_MOCK, type ApiResponse } from "./client";
import { getUser } from "../utils/auth";

/* =========================================================
   디스코드 알림 (학생 / 선생님 공통, 알림 페이지의 "디스코드 알림" 카드)
   ---------------------------------------------------------
   디스코드를 연결하면 앱 알림이 디스코드 개인 DM으로도 옴 (연결할 때 수고 디스코드 서버에도 자동 참가)
   - GET    /api/discord/status         { configured, linked, enabled, inviteUrl, inGuild }
   - GET    /api/discord/authorize-url  { url } → 브라우저를 이 주소로 이동 (서버 설정이 없으면 424)
   - PATCH  /api/discord/settings       { enabled } → 응답은 status와 같음 (연결 전이면 400)
   - POST   /api/discord/test           테스트 DM, 204 (연결 전 400 / DM 실패 424 / 1분에 3번 넘으면 429)
   - DELETE /api/discord/link           연결 해제, 204
   - 연결이 끝나면 서버가 프론트 루트(/)로 ?discord=linked | already-linked | error 를 붙여 돌려보냄
     → App의 Home이 알림 페이지로 넘겨 주고, 알림 페이지가 안내를 띄운 뒤 주소에서 지움
   ========================================================= */

export type DiscordStatus = {
  configured: boolean; // 서버에 디스코드 설정이 있는지 (false면 아직 연결할 수 없음)
  linked: boolean; // 내 계정에 디스코드가 연결됐는지
  enabled: boolean; // 알림 DM 켜짐
  inviteUrl: string | null; // 수고 디스코드 서버 초대 링크 (봇은 같은 서버에 있는 사람에게만 DM을 보낼 수 있음)
  // 수고 디스코드 서버에 들어와 있는지 (연결할 때 자동 참가가 실패하면 false)
  // - 연결 전 / 서버 설정 없음 / 확인 못 함이면 null → "연결됨"만 보여 줌
  inGuild: boolean | null;
};

// 더미 / 실제 서버는 로그인한 역할의 스위치를 따름 (알림과 같음)
const isMock = () => (getUser()?.role === "TEACHER" ? TEACHER_USE_MOCK : USE_MOCK);

const ok = <T>(data: T): ApiResponse<T> => ({ success: true, code: "200", message: "", data });

// ---------- 더미 (서버 없이 화면 확인) ----------
// 연결하면 페이지를 새로 불러오므로(?discord=linked로 돌아옴) 상태를 sessionStorage에 둠 (탭을 닫으면 처음 상태로)
const MOCK_KEY = () => `sugo-discord-mock:${getUser()?.userId ?? "guest"}`;
const MOCK_DEFAULT: DiscordStatus = { configured: true, linked: false, enabled: false, inviteUrl: "https://discord.gg/example", inGuild: null };
const loadMock = (): DiscordStatus => {
  try {
    return { ...MOCK_DEFAULT, ...JSON.parse(sessionStorage.getItem(MOCK_KEY()) ?? "{}") };
  } catch {
    return { ...MOCK_DEFAULT };
  }
};
const saveMock = (next: Partial<DiscordStatus>) => {
  const merged = { ...loadMock(), ...next };
  try {
    sessionStorage.setItem(MOCK_KEY(), JSON.stringify(merged));
  } catch {
    // 저장이 막혀 있어도 지금 응답은 그대로
  }
  return merged;
};

export const getDiscordStatus = async (): Promise<ApiResponse<DiscordStatus>> => {
  if (isMock()) return ok(loadMock());
  return request<ApiResponse<DiscordStatus>>("GET", "/api/discord/status");
};

// 연결 시작: 받은 주소로 이동 (더미는 디스코드에 다녀온 것처럼 ?discord=linked로 돌아옴)
export const getDiscordAuthorizeUrl = async (): Promise<ApiResponse<{ url: string }>> => {
  if (isMock()) {
    saveMock({ linked: true, enabled: true, inGuild: true }); // 연결할 때 자동 참가
    return ok({ url: `${window.location.pathname}?discord=linked` });
  }
  return request<ApiResponse<{ url: string }>>("GET", "/api/discord/authorize-url");
};

export const updateDiscordSettings = async (enabled: boolean): Promise<ApiResponse<DiscordStatus>> => {
  if (isMock()) {
    return ok(saveMock({ enabled }));
  }
  return request<ApiResponse<DiscordStatus>>("PATCH", "/api/discord/settings", { enabled });
};

export const sendDiscordTest = async (): Promise<ApiResponse<null>> => {
  if (isMock()) return ok(null);
  return request<ApiResponse<null>>("POST", "/api/discord/test");
};

export const unlinkDiscord = async (): Promise<ApiResponse<null>> => {
  if (isMock()) {
    saveMock({ linked: false, enabled: false, inGuild: null });
    return ok(null);
  }
  return request<ApiResponse<null>>("DELETE", "/api/discord/link");
};
