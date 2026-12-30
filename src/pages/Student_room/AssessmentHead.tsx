import { openUntil, type Assessment } from "../../api/room";
import { daysUntil, formatDateTime, isPastDue } from "../../utils/date";

// D-3 / D-Day / 마감 (마감은 시각까지 봄: 오늘 마감이어도 시각이 지났으면 "마감")
const dDayLabel = (dueAt: string) => {
  if (isPastDue(dueAt)) return "마감";
  const days = daysUntil(dueAt);
  if (days <= 0) return "D-Day";
  return `D-${days}`;
};

// 수행평가 배지(D-day, 제출 상태) + 제목 + 마감일 (목록 카드와 상세 페이지에서 같이 씀)
function AssessmentHead({ assessment: a, titleId }: { assessment: Assessment; titleId?: string }) {
  const closed = isPastDue(a.dueAt);
  // 기각됐고 아직 다시 낼 수 있으면 D-day 대신 "다시 제출" (마감이 지났어도)
  const reopened = a.rejected !== null && !a.submitted && !isPastDue(openUntil(a));

  return (
    <div className="assessment-summary">
      <span className="assessment-badges">
        {reopened ? (
          <span className="badge badge-rejected">기각됨 · 다시 제출</span>
        ) : (
          <span className={`badge ${closed ? "badge-closed" : "badge-dday"}`}>{dDayLabel(a.dueAt)}</span>
        )}
        {a.submitted && <span className="badge badge-submitted">{a.graded ? "채점 완료" : "제출 완료"}</span>}
      </span>
      <h2 id={titleId} className="assessment-title">
        {a.title}
      </h2>
      <span className="assessment-due">{formatDateTime(a.dueAt)} 마감</span>
    </div>
  );
}

export default AssessmentHead;
