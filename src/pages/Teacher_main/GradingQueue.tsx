import { useNavigate } from "react-router-dom";
import type { TeacherAssessment } from "../../api/teacher";
import { formatShort, toKey } from "../../utils/date";

type Props = {
  assessments: TeacherAssessment[];
};

type Group = {
  key: string;
  label: string; // "역사 서술형 평가 (정약용) - 7/20 마감"
  items: TeacherAssessment[];
};

// 채점 안 된 제출물이 있는 수행평가만 골라서,
// 같은 수행평가를 여러 반에 낸 경우(과목+제목+마감일이 같음) 하나로 묶음
const groupPending = (assessments: TeacherAssessment[]) => {
  const groups = new Map<string, Group>();

  assessments
    .filter((a) => a.submittedCount > a.gradedCount)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    .forEach((a) => {
      const dueKey = toKey(new Date(a.dueAt));
      const key = `${a.subject}|${a.title}|${dueKey}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label: `${a.subject} ${a.title} - ${formatShort(dueKey)} 마감`,
          items: [],
        });
      }
      groups.get(key)!.items.push(a);
    });

  return [...groups.values()];
};

function GradingQueue({ assessments }: Props) {
  const navigate = useNavigate();
  const groups = groupPending(assessments);

  return (
    <section className="card grading-card">
      <h2 className="card-title grading-title">채점 대기</h2>

      {groups.length === 0 ? (
        <div className="empty-state">
          <svg width="90" height="90" viewBox="0 0 90 90" fill="none" aria-hidden="true">
            <circle cx="45" cy="45" r="42" stroke="#C4C4C4" strokeWidth="3.5" />
            <path d="M28 46l12 12 22-24" stroke="#C4C4C4" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p>채점할 게 없어요</p>
        </div>
      ) : (
        <div className="grading-groups">
          {groups.map((group) => (
            <div key={group.key}>
              <p className="grading-group-label">{group.label}</p>

              <ul className="grading-list">
                {group.items.map((a) => (
                  <li key={a.assessmentId} className="grading-item">
                    <div>
                      <p className="grading-class">{a.className} 클래스</p>
                      <p className="grading-count">
                        {a.submittedCount} / {a.totalCount} 제출
                      </p>
                    </div>
                    <button
                      type="button"
                      className="small-yellow-button"
                      onClick={() => navigate(`/teacher/assessments/${a.assessmentId}/grade`)}
                    >
                      채점하기
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default GradingQueue;
