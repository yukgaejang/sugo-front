import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { getUnreadCount, NOTIFICATIONS_CHANGED } from "../../api/notification";
import { getUser, homePathFor } from "../../utils/auth";

// 서버가 알림을 밀어주지 않아서 안 읽은 개수를 이 간격마다 다시 받음
const POLL_MS = 60_000;

// 헤더의 종 아이콘 (안 읽은 알림 개수 빨간 동그라미) → 누르면 알림 페이지
function NotificationBell() {
  const { pathname } = useLocation();
  const role = getUser()?.role ?? null;
  const [count, setCount] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () =>
      getUnreadCount().then(
        (n) => alive && setCount(n),
        () => {} // 개수를 못 받아도 헤더는 그대로
      );

    load();
    const timer = window.setInterval(load, POLL_MS);
    // 다른 탭에 있다 돌아왔을 때 / 알림을 읽거나 지웠을 때 바로 다시 받음
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(NOTIFICATIONS_CHANGED, load);
    };
  }, [pathname]);

  if (!role) return null;
  const to = `${homePathFor(role)}/notifications`;
  const label = count > 0 ? `알림, 안 읽은 알림 ${count}개` : "알림";

  return (
    <Link to={to} className={`noti-bell${pathname === to ? " active" : ""}`} aria-label={label} title="알림">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5zM10 20.5a2 2 0 0 0 4 0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {count > 0 && <span className="noti-bell-badge">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}

export default NotificationBell;
