import { useEffect, useId, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ApiError } from "../../api/client";
import {
  getDiscordAuthorizeUrl,
  getDiscordStatus,
  sendDiscordTest,
  unlinkDiscord,
  updateDiscordSettings,
} from "../../api/discord";
import DeleteConfirmModal from "../../components/common/DeleteConfirmModal";
import { useApi } from "../../hooks/useApi";
import { getErrorMessage } from "../../utils/error";

type Toast = { text: string; tone: "ok" | "error" };

// 디스코드에서 돌아올 때 주소에 붙는 ?discord= 값 → 안내 문구
const RESULT_TOAST: Record<string, Toast> = {
  linked: { text: "연결됐어요. 이제 디스코드로 알림이 와요", tone: "ok" },
  "already-linked": { text: "이 디스코드는 이미 다른 계정에 연결돼 있어요", tone: "error" },
  error: { text: "연결에 실패했어요. 다시 시도해 주세요", tone: "error" },
};

const TOAST_MS = 4000;

// 실패 이유별 문구 (테스트 알림 기준: 400 연결 전 / 424 DM 실패 원인 / 429 너무 자주)
const discordError = (e: unknown, fallback: string) => {
  if (e instanceof ApiError) {
    if (e.status === 400) return "먼저 디스코드를 연결해 주세요";
    // 서버 설정 없음 / DM 실패 (연결 시작 / 테스트 알림 둘 다 424를 줌) → 서버 문구, 없으면 각자 기본 문구
    // (서버 문구가 비면 client.ts가 "요청 실패 (424)"를 넣어서 그것도 기본 문구로)
    if (e.status === 424) return e.message && !e.message.startsWith("요청 실패") ? e.message : fallback;
    if (e.status === 429) return "테스트 알림은 1분에 3번까지 보낼 수 있어요. 잠시 후 다시 시도해 주세요";
  }
  return getErrorMessage(e, fallback);
};

// 알림 페이지 위의 "디스코드 알림" 카드
// - 연결 전: [디스코드 알림 받기] 버튼 하나 → 디스코드 허용 화면 → 허용하면 연결 + 수고 서버 자동 참가 → ?discord=결과로 돌아옴
// - 연결됨 표시: inGuild true → "연결됨 · 서버에 참여 중이에요", false → "연결됨" + 서버 참가 안내, null(확인 못 함) → "연결됨"만
// - 서버 참가 링크는 inGuild가 false일 때 (또는 테스트 DM이 424로 실패했을 때)
// - 연결 후: 알림 DM 켜기 / 끄기, [테스트 알림 보내기], [연결 해제] (확인 팝업)
function DiscordSettings() {
  const titleId = useId();
  const [params, setParams] = useSearchParams();
  const { data: status, error: loadError, reload: load, setData: setStatus } = useApi(
    async () => (await getDiscordStatus()).data,
    [],
  );
  const [busy, setBusy] = useState<"connect" | "toggle" | "test" | null>(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [dmFailed, setDmFailed] = useState(false); // 테스트 DM이 424로 실패 → 서버에 안 들어와 있을 수 있어서 참가 링크를 보여 줌
  // 디스코드에서 돌아왔으면(?discord=결과) 처음부터 결과 안내를 띄움
  const [toast, setToast] = useState<Toast | null>(() => RESULT_TOAST[params.get("discord") ?? ""] ?? null);
  const showToast = (next: Toast) => setToast(next);

  // 안내는 몇 초 뒤 사라짐 (새 안내가 뜨면 다시 셈)
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // 주소에서 ?discord= 를 지움 (새로고침해도 안내가 다시 뜨지 않게)
  const hasResult = params.has("discord");
  useEffect(() => {
    if (!hasResult) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("discord");
        return next;
      },
      { replace: true },
    );
  }, [hasResult, setParams]);

  const connect = async () => {
    if (busy) return;
    setBusy("connect");
    try {
      const res = await getDiscordAuthorizeUrl();
      window.location.href = res.data.url; // 디스코드 허용 화면으로 (돌아오면 이 페이지가 다시 열림)
    } catch (e) {
      showToast({ text: discordError(e, "디스코드 연결을 시작하지 못했어요"), tone: "error" });
      setBusy(null);
    }
  };

  const toggle = async () => {
    if (!status || busy) return;
    setBusy("toggle");
    try {
      const res = await updateDiscordSettings(!status.enabled);
      setStatus(() => res.data);
      showToast({ text: res.data.enabled ? "디스코드 알림을 켰어요" : "디스코드 알림을 껐어요", tone: "ok" });
    } catch (e) {
      showToast({ text: discordError(e, "알림 설정을 바꾸지 못했어요"), tone: "error" });
      if (e instanceof ApiError && e.status === 400) load(); // 연결이 풀린 상태면 화면도 맞춤
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    if (busy) return;
    setBusy("test");
    try {
      await sendDiscordTest();
      showToast({ text: "테스트 알림을 보냈어요. 디스코드 DM을 확인해 주세요", tone: "ok" });
    } catch (e) {
      showToast({ text: discordError(e, "테스트 알림을 보내지 못했어요"), tone: "error" });
      if (e instanceof ApiError && e.status === 424) setDmFailed(true);
    } finally {
      setBusy(null);
    }
  };

  const unlink = async () => {
    await unlinkDiscord(); // 실패하면 팝업이 문구를 보여 주고 그대로 둠
    setStatus((prev) => (prev ? { ...prev, linked: false, enabled: false, inGuild: null } : prev));
    setDmFailed(false);
    showToast({ text: "디스코드 연결을 해제했어요", tone: "ok" });
  };

  const renderBody = () => {
    if (loadError) {
      return (
        <div className="discord-row">
          <p className="discord-desc discord-desc-error" role="alert">
            디스코드 연결 상태를 불러오지 못했어요
          </p>
          <button type="button" className="discord-button" onClick={load}>
            다시 시도
          </button>
        </div>
      );
    }
    if (!status) return <p className="discord-desc">불러오는 중...</p>;

    if (!status.configured) {
      return (
        <div className="discord-row">
          <p className="discord-desc">디스코드 알림을 준비하고 있어요. 조금만 기다려 주세요</p>
          <button type="button" className="discord-button primary" disabled>
            디스코드 알림 받기
          </button>
        </div>
      );
    }

    if (!status.linked) {
      return (
        <div className="discord-row">
          <p className="discord-desc">버튼을 누르고 디스코드에서 허용하면 앱 알림이 디스코드 DM으로도 와요</p>
          <button type="button" className="discord-button primary" onClick={connect} disabled={busy !== null}>
            {busy === "connect" ? "이동 중..." : "디스코드 알림 받기"}
          </button>
        </div>
      );
    }

    return (
      <>
        <div className="discord-row">
          <p className="discord-desc">
            {status.enabled ? "앱 알림이 디스코드 DM으로도 와요" : "디스코드 알림이 꺼져 있어요"}
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={status.enabled}
            aria-label="디스코드 알림 받기"
            className={`discord-switch${status.enabled ? " on" : ""}`}
            onClick={toggle}
            disabled={busy !== null}
          >
            <span className="discord-switch-knob" />
          </button>
        </div>
        <div className="discord-actions">
          <button type="button" className="discord-button" onClick={test} disabled={busy !== null}>
            {busy === "test" ? "보내는 중..." : "테스트 알림 보내기"}
          </button>
          <button type="button" className="discord-button danger" onClick={() => setConfirmUnlink(true)} disabled={busy !== null}>
            연결 해제
          </button>
        </div>
      </>
    );
  };

  return (
    <section className="discord-card" aria-labelledby={titleId}>
      <div className="discord-head">
        <span className="discord-logo" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path
              fill="currentColor"
              d="M19.3 5.3A16.6 16.6 0 0 0 15.2 4l-.5 1a15.4 15.4 0 0 0-5.4 0l-.5-1a16.6 16.6 0 0 0-4.1 1.3C2.1 9.2 1.4 13 1.7 16.7a16.7 16.7 0 0 0 5 2.5l1.1-1.7a10.8 10.8 0 0 1-1.7-.8l.4-.3a11.9 11.9 0 0 0 11 0l.4.3c-.5.3-1.1.6-1.7.8l1.1 1.7a16.6 16.6 0 0 0 5-2.5c.4-4.3-.7-8-3-11.4ZM8.6 14.4c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2Zm6.8 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2Z"
            />
          </svg>
        </span>
        <h2 id={titleId}>디스코드 알림</h2>
        {status && !status.configured && <span className="discord-badge">준비 중</span>}
        {status?.linked && (
          <span className="discord-badge linked">{status.inGuild ? "연결됨 · 서버에 참여 중이에요" : "연결됨"}</span>
        )}
      </div>

      {renderBody()}

      {/* 봇은 같은 디스코드 서버에 있는 사람에게만 DM을 보낼 수 있음
          연결할 때 자동으로 참가되므로, 자동 참가가 실패했을 때만 보조로 안내 (실패해도 연결은 성공으로 처리됨) */}
      {status?.linked && status.inviteUrl && (status.inGuild === false || dmFailed) && (
        <p className="discord-note">
          서버에 들어와야 알림을 받을 수 있어요.{" "}
          <a href={status.inviteUrl} target="_blank" rel="noopener noreferrer">
            서버 참가하기
          </a>
        </p>
      )}

      {confirmUnlink && (
        <DeleteConfirmModal
          title="디스코드 연결을 해제할까요?"
          onConfirm={unlink}
          errorMessage="연결을 해제하지 못했어요"
          confirmLabel="연결 해제"
          loadingLabel="해제 중..."
          onClose={() => setConfirmUnlink(false)}
        >
          <p>해제하면 앱 알림이 더 이상 디스코드 DM으로 오지 않아요.</p>
          <p>다시 연결하면 언제든 받을 수 있어요.</p>
        </DeleteConfirmModal>
      )}

      {toast && (
        <div className={`discord-toast ${toast.tone}`} role={toast.tone === "error" ? "alert" : "status"}>
          {toast.text}
        </div>
      )}
    </section>
  );
}

export default DiscordSettings;
