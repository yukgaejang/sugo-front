import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import { useApi } from "../../hooks/useApi";
import {
  deleteNotification,
  getNotifications,
  readAllNotifications,
  readNotification,
  type Notification,
} from "../../api/notification";
import { getUser, homePathFor } from "../../utils/auth";
import { getErrorMessage } from "../../utils/error";
import CategoryIcon from "./CategoryIcon";
import { CATEGORIES, categoryOf, dayLabel, formatTime, linkOf, splitMessage, type Category } from "./notificationView";
import "./notifications.css";

type Filter = "전체" | "안 읽음" | Category;

// 알림 페이지 (학생 /student/notifications, 선생님 /teacher/notifications)
// - 위 칩으로 종류별 / 안 읽음만 거르기, 날짜(오늘 / 어제 / M월 D일)별로 묶어서 최신순
// - "OOO 보기"를 누르면 읽음 처리하고 그 화면으로 이동
function Notifications() {
  const navigate = useNavigate();
  const role = getUser()?.role ?? null;
  const homePath = homePathFor(role);
  const { data, error, reload, setData } = useApi(async () => (await getNotifications()).data, []);
  const [filter, setFilter] = useState<Filter>("전체");
  const [actionError, setActionError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);

  if (!data) {
    return (
      <div className="student-page">
        <Header homePath={homePath} />
        <PageStatus error={error} onRetry={reload} homePath={homePath} />
      </div>
    );
  }

  const { items, roomNames, hasMore } = data;
  const unread = items.filter((n) => !n.read).length;

  // 칩: 전체 / 안 읽음 + 지금 있는 종류만 (정해진 순서대로)
  const counts = new Map<Category, number>();
  for (const n of items) {
    const c = categoryOf(n.type, role);
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const chips: { key: Filter; count: number }[] = [
    { key: "전체", count: items.length },
    { key: "안 읽음", count: unread },
    ...CATEGORIES.filter((c) => counts.has(c)).map((c) => ({ key: c as Filter, count: counts.get(c) ?? 0 })),
  ];

  const shown = items.filter((n) =>
    filter === "전체" ? true : filter === "안 읽음" ? !n.read : categoryOf(n.type, role) === filter
  );

  // 날짜별 묶음 (이미 최신순이라 순서대로 붙이면 됨)
  const groups: { label: string; list: Notification[] }[] = [];
  for (const n of shown) {
    const label = dayLabel(n.createdAt);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.list.push(n);
    else groups.push({ label, list: [n] });
  }

  const patch = (fn: (list: Notification[]) => Notification[]) =>
    setData((prev) => (prev ? { ...prev, items: fn(prev.items) } : prev));

  const run = async (job: () => Promise<void>, fail: string) => {
    setActionError("");
    try {
      await job();
    } catch (e) {
      setActionError(getErrorMessage(e, fail));
    }
  };

  const markAll = () =>
    run(async () => {
      await readAllNotifications();
      patch((list) => list.map((n) => ({ ...n, read: true })));
    }, "모두 읽음 처리하지 못했어요");

  const remove = (id: number) =>
    run(async () => {
      await deleteNotification(id);
      patch((list) => list.filter((n) => n.id !== id));
    }, "알림을 지우지 못했어요");

  // 링크를 누르면 읽음 처리 후 이동 (읽음 처리가 실패해도 이동은 함)
  const open = (n: Notification, to: string) => {
    if (!n.read) {
      patch((list) => list.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      readNotification(n.id).catch(() => {});
    }
    navigate(to);
  };

  const loadMore = async () => {
    const last = items[items.length - 1];
    if (!last) return;
    setLoadingMore(true);
    await run(async () => {
      const res = await getNotifications(last.id);
      setData((prev) =>
        prev && {
          items: [...prev.items, ...res.data.items.filter((n) => !prev.items.some((x) => x.id === n.id))],
          roomNames: { ...prev.roomNames, ...res.data.roomNames },
          hasMore: res.data.hasMore,
        }
      );
    }, "알림을 더 불러오지 못했어요");
    setLoadingMore(false);
  };

  return (
    <div className="student-page">
      <Header homePath={homePath} />
      <main className="noti-page">
        <Link to={homePath} className="noti-back">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14.5 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          메인으로
        </Link>

        <div className="noti-head">
          <div>
            <h1>알림</h1>
            <p>{unread > 0 ? `안 읽은 알림 ${unread}개` : "모든 알림을 읽었어요"}</p>
          </div>
          <button type="button" className="noti-read-all" onClick={markAll} disabled={unread === 0}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2.5 12.5l4 4 8-9M10.5 16.5l1 0 8-9" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            모두 읽음
          </button>
        </div>

        {actionError && (
          <p className="noti-error" role="alert">
            {actionError}
          </p>
        )}

        <section className="noti-card">
          <div className="noti-chips" role="tablist" aria-label="알림 종류">
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                role="tab"
                aria-selected={filter === c.key}
                className={`noti-chip${filter === c.key ? " active" : ""}`}
                onClick={() => setFilter(c.key)}
              >
                {c.key}
                <span className={`noti-chip-count${c.key === "안 읽음" && c.count > 0 ? " unread" : ""}`}>{c.count}</span>
              </button>
            ))}
          </div>

          <div className="noti-list">
            {groups.length === 0 ? (
              <p className="noti-empty">{filter === "안 읽음" ? "안 읽은 알림이 없어요" : "알림이 없어요"}</p>
            ) : (
              groups.map((g) => (
                <div key={g.label} className="noti-group">
                  <h2 className="noti-day">{g.label}</h2>
                  <ul>
                    {g.list.map((n) => {
                      const category = categoryOf(n.type, role);
                      const { title, body } = splitMessage(n.message);
                      const link = linkOf(n, role);
                      const room = n.classroomId ? roomNames[n.classroomId] : "";
                      return (
                        <li key={n.id} className={`noti-item${n.read ? "" : " unread"}`}>
                          <span className="noti-dot" aria-label={n.read ? undefined : "안 읽음"} />
                          <span className="noti-icon">
                            <CategoryIcon category={category} />
                          </span>
                          <div className="noti-body">
                            <p className="noti-meta">
                              <b>{category}</b>
                              {room && <span> · {room}</span>}
                            </p>
                            <p className="noti-title">{title}</p>
                            {body && <p className="noti-text">{body}</p>}
                            {link && (
                              <button type="button" className="noti-link" onClick={() => open(n, link.to)}>
                                {link.label}
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                  <path d="M9.5 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </button>
                            )}
                          </div>
                          <div className="noti-side">
                            <time dateTime={n.createdAt}>{formatTime(n.createdAt)}</time>
                            <button type="button" className="noti-delete" aria-label="알림 지우기" onClick={() => remove(n.id)}>
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                              </svg>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
            {hasMore && (
              <button type="button" className="noti-more" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? "불러오는 중..." : "이전 알림 더 보기"}
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default Notifications;
