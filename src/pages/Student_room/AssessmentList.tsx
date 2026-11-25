import { useState } from "react";
import type { Assessment } from "../../api/room";
import { daysUntil, formatDateTime } from "../../utils/date";
import Markdown from "../../components/common/Markdown";

type Props = {
  assessments: Assessment[];
  selectedId: number | null;
  onSelect: (id: number) => void;
};

// 설명이 이보다 길면 접어두고 "더보기" 표시
const LONG_LINES = 6;
const LONG_LENGTH = 180;

const isLong = (text: string) =>
  text.split("\n").length > LONG_LINES || text.length > LONG_LENGTH;

// D-3 / D-Day / 마감
const dDayLabel = (days: number) => {
  if (days < 0) return "마감";
  if (days === 0) return "D-Day";
  return `D-${days}`;
};

function AssessmentList({ assessments, selectedId, onSelect }: Props) {
  // 펼쳐둔 카드 id
  const [expanded, setExpanded] = useState<number[]>([]);

  const toggleExpand = (id: number) => {
    setExpanded(expanded.includes(id) ? expanded.filter((x) => x !== id) : [...expanded, id]);
  };

  if (assessments.length === 0) {
    return (
      <section className="card assessment-empty">
        <div className="empty-state">
          <svg width="80" height="96" viewBox="0 0 80 96" fill="none" aria-hidden="true">
            <rect x="4" y="10" width="72" height="82" rx="10" stroke="#C4C4C4" strokeWidth="4" />
            <rect x="26" y="2" width="28" height="16" rx="8" fill="#FFFFFF" stroke="#C4C4C4" strokeWidth="4" />
            <path d="M24 52l11 11 21-22" stroke="#C4C4C4" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p>진행중인 수행평가가 없어요</p>
        </div>
      </section>
    );
  }

  return (
    <ul className="assessment-list">
      {assessments.map((a) => {
        const days = daysUntil(a.dueAt);
        const closed = days < 0;
        const open = expanded.includes(a.assessmentId);
        const long = isLong(a.description);

        return (
          <li
            key={a.assessmentId}
            className={`card assessment-card ${
              a.assessmentId === selectedId ? "selected" : ""
            } ${closed ? "closed" : ""}`}
          >
            {/* 왼쪽: 클릭하면 제출 대상으로 선택 */}
            <button
              type="button"
              className="assessment-summary"
              onClick={() => onSelect(a.assessmentId)}
              disabled={closed}
              aria-pressed={a.assessmentId === selectedId}
            >
              <span className="assessment-badges">
                <span className={`badge ${closed ? "badge-closed" : "badge-dday"}`}>
                  {dDayLabel(days)}
                </span>
                {a.submitted && <span className="badge badge-submitted">제출 완료</span>}
              </span>
              <span className="assessment-title">{a.title}</span>
              <span className="assessment-due">{formatDateTime(a.dueAt)} 마감</span>
            </button>

            {/* 오른쪽: 설명 */}
            <div className="assessment-desc">
              {/* 선생님이 마크다운으로 쓴 내용 (예전 일반 글도 줄바꿈 그대로 보임) */}
              <Markdown className={open ? "" : "clamped"}>{a.description}</Markdown>
              {long && (
                <button
                  type="button"
                  className="more-button"
                  onClick={() => toggleExpand(a.assessmentId)}
                >
                  {open ? "접기" : "...더보기"}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default AssessmentList;
