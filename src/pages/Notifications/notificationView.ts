import type { Notification, NotificationType } from "../../api/notification";
import type { Role } from "../../utils/auth";
import { WEEKDAYS, toKey, todayKey, daysFromToday } from "../../utils/date";

/* =========================
   알림 한 건을 화면에 어떻게 보여줄지 (종류 이름, 아이콘, 이동할 곳)
========================= */

// 알림마다 위에 작게 붙는 종류 이름 (아이콘도 이걸로 고름)
export type Category = "새 수행평가" | "수정" | "마감" | "공지" | "질문" | "Q&A 답변" | "제출" | "점수" | "기각" | "참여";

export const categoryOf = (type: NotificationType, role: Role | null): Category => {
  switch (type) {
    case "ASSESSMENT_CREATED":
      return "새 수행평가";
    case "ASSESSMENT_UPDATED":
      return "수정";
    case "ASSESSMENT_DUE_SOON":
    case "TODO_DUE_SOON":
      return "마감";
    case "NOTICE_CREATED":
      return "공지";
    case "QNA_QUESTION":
    case "COMMENT_QUESTION":
      return "질문";
    // 선생님이 받는 QNA_REPLY는 "학생이 자기 질문에 글을 더 썼어요"라서 질문 쪽
    case "QNA_REPLY":
      return role === "TEACHER" ? "질문" : "Q&A 답변";
    case "COMMENT_REPLY":
      return "Q&A 답변";
    case "SUBMISSION_SUBMITTED":
      return "제출";
    case "SUBMISSION_GRADED":
      return "점수";
    case "SUBMISSION_REJECTED":
      return "기각";
    case "CLASSROOM_JOINED":
      return "참여";
  }
};

// 아래 "OOO 보기 >" 링크 (이동할 곳이 없으면 null)
export const linkOf = (n: Notification, role: Role | null): { to: string; label: string } | null => {
  const room = n.classroomId;
  const assessment = n.assessmentId;
  if (role === "TEACHER") {
    switch (n.type) {
      case "SUBMISSION_SUBMITTED":
        return assessment ? { to: `/teacher/assessments/${assessment}/grade`, label: "채점하러 가기" } : null;
      case "QNA_QUESTION":
      case "QNA_REPLY":
        return room ? { to: `/teacher/room/${room}/qna`, label: "질문 보기" } : null;
      case "CLASSROOM_JOINED":
        return room ? { to: `/teacher/room/${room}`, label: "방 보기" } : null;
      default:
        return room ? { to: `/teacher/room/${room}`, label: "방으로 가기" } : null;
    }
  }
  const detail = room && assessment ? `/student/room/${room}?assessment=${assessment}` : null;
  switch (n.type) {
    case "ASSESSMENT_CREATED":
      return detail ? { to: detail, label: "수행평가 보기" } : null;
    case "ASSESSMENT_UPDATED":
      return detail ? { to: detail, label: "바뀐 내용 보기" } : null;
    case "ASSESSMENT_DUE_SOON":
      return detail ? { to: detail, label: "제출하러 가기" } : null;
    case "COMMENT_REPLY":
      return detail ? { to: detail, label: "답변 보기" } : null;
    case "SUBMISSION_GRADED":
      return detail ? { to: detail, label: "점수 보기" } : null;
    case "SUBMISSION_REJECTED":
      return detail ? { to: detail, label: "다시 제출하러 가기" } : null;
    case "QNA_REPLY":
      return room ? { to: `/student/room/${room}/qna`, label: "답변 보기" } : null;
    case "NOTICE_CREATED":
      return room ? { to: `/student/room/${room}`, label: "공지 보기" } : null;
    case "TODO_DUE_SOON":
      return { to: "/student", label: "할 일 보기" };
    default:
      return room ? { to: `/student/room/${room}`, label: "방으로 가기" } : null;
  }
};

// 서버 문구 끝의 "(12월 24일 23:59)" / "(마감 12월 28일 23:59)"는 아래 줄로 내림
export const splitMessage = (message: string): { title: string; body: string } => {
  // 기각: "'보고서' 과제가 기각됐어요. (12/29 09:30까지 다시 제출) 사유: 링크가 안 열려요"
  //   → 제목 "'보고서' 과제가 기각됐어요.", 아래 줄 "사유: 링크가 안 열려요 · 12/29 09:30까지 다시 제출"
  const rejected = message.match(/^(.*?)\s*\(([^()]*까지 다시 제출)\)\s*(사유:[\s\S]*)$/);
  if (rejected) return { title: rejected[1], body: `${rejected[3].trim()} · ${rejected[2].trim()}` };

  const match = message.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  if (!match) return { title: message, body: "" };
  const inner = match[2].trim();
  return { title: match[1], body: inner.startsWith("마감") ? inner.replace(/^마감\s*/, "") + " 마감" : inner + " 마감" };
};

// "오전 9:00"
export const formatTime = (iso: string) => {
  const d = new Date(iso);
  const h = d.getHours();
  return `${h < 12 ? "오전" : "오후"} ${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, "0")}`;
};

// 날짜 묶음 제목: "오늘" / "어제" / "12월 20일 (일)"
export const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const key = toKey(d);
  if (key === todayKey()) return "오늘";
  if (key === daysFromToday(-1)) return "어제";
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
};
