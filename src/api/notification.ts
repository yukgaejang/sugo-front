import { request, TEACHER_USE_MOCK, USE_MOCK, type ApiResponse } from "./client";
import { splitClassroomName, toIso, type ServerClassroom } from "./serverCommon";
import { getUser } from "../utils/auth";

/* =========================================================
   알림 (학생 / 선생님 공통, 헤더 종 아이콘 + 알림 페이지)
   ---------------------------------------------------------
   서버에 저장된 알림을 조회 (실시간 푸시는 없어서 헤더가 안 읽은 개수를 주기적으로 다시 받음)
   - GET    /api/notifications?beforeId=&unreadOnly=&size=  최신순, size 최대 100
   - GET    /api/notifications/unread-count                 { count }
   - PATCH  /api/notifications/{id}/read                    읽음 처리
   - PATCH  /api/notifications/read-all                     모두 읽음
   - DELETE /api/notifications/{id}                         삭제
   더미 / 실제 서버는 로그인한 역할의 스위치를 따름 (선생님 → TEACHER_USE_MOCK, 학생 → USE_MOCK)
   ========================================================= */

export type NotificationType =
  | "ASSESSMENT_CREATED"
  | "ASSESSMENT_UPDATED"
  | "ASSESSMENT_DUE_SOON"
  | "NOTICE_CREATED"
  | "QNA_QUESTION"
  | "QNA_REPLY"
  | "COMMENT_QUESTION"
  | "COMMENT_REPLY"
  | "SUBMISSION_SUBMITTED"
  | "SUBMISSION_GRADED"
  | "SUBMISSION_REJECTED" // 선생님이 과제를 기각함 → 학생 (사유 + 다시 낼 수 있는 시한)
  | "CLASSROOM_JOINED"
  | "TODO_DUE_SOON";

export type Notification = {
  id: number;
  type: NotificationType;
  message: string;
  classroomId: number | null;
  assessmentId: number | null;
  targetId: number | null;
  read: boolean;
  createdAt: string; // ISO
};

// 알림 페이지에서 쓰는 모양 (방 이름을 붙여서)
export type NotificationList = {
  items: Notification[];
  roomNames: Record<number, string>; // classroomId → "수학" (과목, 없으면 방 이름)
  hasMore: boolean; // 더 오래된 알림이 남았을 수 있는지
};

export const PAGE_SIZE = 50;

// 알림을 읽거나 지웠을 때 헤더의 안 읽은 개수를 바로 다시 받게 알리는 이벤트
export const NOTIFICATIONS_CHANGED = "sugo-notifications-changed";
const notifyChanged = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));

const isMock = () => (getUser()?.role === "TEACHER" ? TEACHER_USE_MOCK : USE_MOCK);

/* =========================
   실제 서버
========================= */

type ServerNotification = Omit<Notification, "createdAt"> & { createdAt: string | null };

const toNotification = (n: ServerNotification): Notification => ({ ...n, createdAt: toIso(n.createdAt) });

const serverList = async (beforeId?: number, unreadOnly = false): Promise<ApiResponse<NotificationList>> => {
  const query = `size=${PAGE_SIZE}${beforeId ? `&beforeId=${beforeId}` : ""}${unreadOnly ? "&unreadOnly=true" : ""}`;
  const [res, rooms] = await Promise.all([
    request<ApiResponse<ServerNotification[]>>("GET", `/api/notifications?${query}`),
    // 방 이름은 없어도 알림은 보여줌
    request<ApiResponse<ServerClassroom[]>>("GET", "/api/classrooms/my").then(
      (r) => r.data,
      (): ServerClassroom[] => []
    ),
  ]);
  const roomNames: Record<number, string> = {};
  for (const r of rooms) roomNames[r.id] = splitClassroomName(r.name).subject || r.name;
  const items = (res.data ?? []).map(toNotification);
  return { ...res, data: { items, roomNames, hasMore: items.length === PAGE_SIZE } };
};

/* =========================
   더미 데이터 (서버 없이 화면 확인용)
========================= */

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const mockStudent = (): Notification[] => [
  { id: 7, type: "ASSESSMENT_DUE_SOON", message: "아직 제출하지 않은 수행평가 '서술형 평가' 마감이 얼마 남지 않았어요. (12월 24일 23:59)", classroomId: 1, assessmentId: 1, targetId: 1, read: false, createdAt: ago(30) },
  { id: 6, type: "ASSESSMENT_UPDATED", message: "수행평가 '말하기 평가' 마감 변경: 12월 26일 23:59", classroomId: 2, assessmentId: 4, targetId: 4, read: false, createdAt: ago(60) },
  { id: 5, type: "QNA_REPLY", message: "이예은 선생님이 내 Q&A 질문에 답글을 남겼어요.", classroomId: 1, assessmentId: null, targetId: 1, read: false, createdAt: ago(90) },
  { id: 4, type: "ASSESSMENT_CREATED", message: "새 수행평가 '정약용 수행평가' (마감 12월 28일 23:59)", classroomId: 3, assessmentId: 5, targetId: 5, read: true, createdAt: ago(60 * 26) },
  { id: 3, type: "NOTICE_CREATED", message: "새 공지 '발표 순서 안내'", classroomId: 3, assessmentId: null, targetId: 1, read: true, createdAt: ago(60 * 29) },
  { id: 2, type: "SUBMISSION_GRADED", message: "'독서 감상문' 과제 채점이 끝났어요.", classroomId: 1, assessmentId: 2, targetId: 2, read: true, createdAt: ago(60 * 50) },
  { id: 1, type: "TODO_DUE_SOON", message: "할 일 '단어 외우기' 마감이 얼마 남지 않았어요. (12월 23일 23:59)", classroomId: null, assessmentId: null, targetId: 1, read: true, createdAt: ago(60 * 80) },
];

const mockTeacher = (): Notification[] => [
  { id: 5, type: "SUBMISSION_SUBMITTED", message: "김민수 학생이 '서술형 평가' 과제를 제출했어요.", classroomId: 1, assessmentId: 1, targetId: 1, read: false, createdAt: ago(20) },
  { id: 4, type: "QNA_QUESTION", message: "박지은 학생이 Q&A에 질문을 남겼어요.", classroomId: 1, assessmentId: null, targetId: 1, read: false, createdAt: ago(70) },
  { id: 3, type: "COMMENT_QUESTION", message: "익명 학생이 수행평가 '말하기 평가'에 질문을 남겼어요.", classroomId: 2, assessmentId: 4, targetId: 1, read: true, createdAt: ago(60 * 27) },
  { id: 2, type: "CLASSROOM_JOINED", message: "이서준 학생이 '2학년 1반 수학' 학급에 참여했어요.", classroomId: 1, assessmentId: null, targetId: 1, read: true, createdAt: ago(60 * 50) },
];

let mockStore: { role: string; items: Notification[] } | null = null;
const mockItems = () => {
  const role = getUser()?.role ?? "STUDENT";
  if (mockStore?.role !== role) mockStore = { role, items: role === "TEACHER" ? mockTeacher() : mockStudent() };
  return mockStore.items;
};
const ok = <T,>(data: T): Promise<ApiResponse<T>> =>
  new Promise((resolve) => setTimeout(() => resolve({ success: true, code: "OK", message: "", data }), 200));
const MOCK_ROOM_NAMES: Record<number, string> = { 1: "수학", 2: "영어", 3: "사회" };

/* =========================
   화면에서 쓰는 함수
========================= */

// 내 알림 목록 (beforeId를 주면 그보다 오래된 알림, unreadOnly면 안 읽은 알림만 - 서버가 거름)
export const getNotifications = (beforeId?: number, unreadOnly = false) =>
  isMock()
    ? ok<NotificationList>({
        items: beforeId ? [] : mockItems().filter((n) => !unreadOnly || !n.read).map((n) => ({ ...n })),
        roomNames: MOCK_ROOM_NAMES,
        hasMore: false,
      })
    : serverList(beforeId, unreadOnly);

// 안 읽은 알림 개수 (헤더 종 아이콘)
export const getUnreadCount = async () => {
  if (isMock()) return mockItems().filter((n) => !n.read).length;
  const res = await request<ApiResponse<{ count: number }>>("GET", "/api/notifications/unread-count");
  return res.data?.count ?? 0;
};

export const readNotification = async (id: number) => {
  if (isMock()) mockItems().forEach((n) => n.id === id && (n.read = true));
  else await request("PATCH", `/api/notifications/${id}/read`);
  notifyChanged();
};

export const readAllNotifications = async () => {
  if (isMock()) mockItems().forEach((n) => (n.read = true));
  else await request("PATCH", "/api/notifications/read-all");
  notifyChanged();
};

export const deleteNotification = async (id: number) => {
  if (isMock()) mockStore = mockStore && { ...mockStore, items: mockStore.items.filter((n) => n.id !== id) };
  else await request("DELETE", `/api/notifications/${id}`);
  notifyChanged();
};
