import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { TeacherAssessment } from "../../api/teacher";
import { daysUntil, formatDateTime } from "../../utils/date";
import DeleteAssessmentModal from "./DeleteAssessmentModal";

type Props = {
  assessments: TeacherAssessment[];
  onDeleted: (assessmentId: number) => void; // 삭제 성공 → 목록에서 빼기
};

type Filter = "all" | "open" | "closed";

const EMPTY_TEXT: Record<Filter, string> = {
  all: "등록된 수행평가가 없어요",
  open: "진행중인 수행평가가 없어요",
  closed: "종료된 수행평가가 없어요",
};

function AssessmentManager({ assessments, onDeleted }: Props) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>("all");
  const [deleting, setDeleting] = useState<TeacherAssessment | null>(null); // 삭제 확인 팝업을 연 수행평가

  // 마감 안 지났으면 진행중 (진행중 먼저, 그 안에선 마감 빠른 순)
  const isOpen = (a: TeacherAssessment) => daysUntil(a.dueAt) >= 0;
  const sorted = [...assessments].sort(
    (a, b) => Number(isOpen(b)) - Number(isOpen(a)) || a.dueAt.localeCompare(b.dueAt)
  );
  const openList = sorted.filter(isOpen);
  const closedList = sorted.filter((a) => !isOpen(a));
  const visible = filter === "open" ? openList : filter === "closed" ? closedList : sorted;

  const chips: { value: Filter; label: string }[] = [
    { value: "all", label: `전체 ${sorted.length}개` },
    { value: "open", label: `진행중 ${openList.length}개` },
    { value: "closed", label: `종료 ${closedList.length}개` },
  ];

  return (
    <section className="card manage-card">
      <h2 className="manage-title">수행평가 관리</h2>

      {assessments.length > 0 && (
        <div className="filter-chips" role="tablist">
          {chips.map((chip) => (
            <button
              key={chip.value}
              type="button"
              role="tab"
              aria-selected={filter === chip.value}
              className={`filter-chip ${filter === chip.value ? "selected" : ""}`}
              onClick={() => setFilter(chip.value)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="empty-state manage-empty">
          <svg width="80" height="96" viewBox="0 0 80 96" fill="none" aria-hidden="true">
            <rect x="4" y="10" width="72" height="82" rx="10" stroke="#C4C4C4" strokeWidth="4" />
            <rect x="26" y="2" width="28" height="16" rx="8" fill="#FFFFFF" stroke="#C4C4C4" strokeWidth="4" />
            <path d="M24 52l11 11 21-22" stroke="#C4C4C4" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p>{EMPTY_TEXT[filter]}</p>
        </div>
      ) : (
        <ul className="manage-list">
          {visible.map((a) => {
            const open = isOpen(a);
            const rate = a.totalCount > 0 ? Math.round((a.submittedCount / a.totalCount) * 100) : 0;

            return (
              <li key={a.assessmentId} className="manage-item">
                <span className={`status-badge ${open ? "open" : "closed"}`}>
                  {open ? "진행중" : "종료"}
                </span>

                <div className="manage-heading">
                  <h3>{a.title}</h3>
                  <span>{formatDateTime(a.dueAt)} 마감</span>
                </div>

                <div className="manage-bottom">
                  <dl className="manage-stats">
                    <div>
                      <dt>제출</dt>
                      <dd>
                        {a.submittedCount} / {a.totalCount}명
                      </dd>
                    </div>
                    <div>
                      <dt>제출률</dt>
                      <dd>{rate}%</dd>
                    </div>
                  </dl>

                  <div className="manage-actions">
                    <button
                      type="button"
                      className="outline-button"
                      onClick={() => navigate(`/teacher/assessments/${a.assessmentId}/edit`)}
                    >
                      수정하기
                    </button>
                    <button
                      type="button"
                      className="yellow-button"
                      onClick={() => navigate(`/teacher/assessments/${a.assessmentId}/grade`)}
                    >
                      채점하기
                    </button>
                    <button
                      type="button"
                      className="delete-outline-button"
                      onClick={() => setDeleting(a)}
                      aria-label={`${a.title} 삭제`}
                    >
                      삭제
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {deleting && (
        <DeleteAssessmentModal
          assessment={deleting}
          onDeleted={(id) => {
            setDeleting(null);
            onDeleted(id);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  );
}

export default AssessmentManager;
