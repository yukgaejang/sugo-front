import type { ScoreItem } from "../../api/room";

type Props = {
  scores: ScoreItem[];
};

function ScoreList({ scores }: Props) {
  if (scores.length === 0) {
    return (
      <section className="card score-card">
        <div className="empty-state">
          <svg width="72" height="66" viewBox="0 0 72 66" fill="none" aria-hidden="true">
            <path d="M44 50H6a3 3 0 01-3-3V5a3 3 0 013-3h60a3 3 0 013 3v22" stroke="#C4C4C4" strokeWidth="3.5" />
            <path d="M14 16h40M14 26h22M14 36h14" stroke="#C4C4C4" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="56" cy="42" r="9" stroke="#C4C4C4" strokeWidth="3.5" />
            <path d="M49 49l-3 15 10-6 10 6-3-15" stroke="#C4C4C4" strokeWidth="3.5" strokeLinejoin="round" />
          </svg>
          <p>진행중인 수행평가가 없어요</p>
        </div>
      </section>
    );
  }

  return (
    <section className="card score-card">
      <h2 className="card-title">점수 확인</h2>

      <ul className="score-list">
        {scores.map((s) => (
          <li key={s.assessmentId} className="score-item">
            <p className="score-title" title={s.title}>
              {s.title}
            </p>
            {!s.submitted ? (
              <span className="score-pending">미제출</span>
            ) : s.score === null ? (
              // 냈는데 아직 채점 전 → 노란색으로 구분
              <span className="score-pending waiting">채점 전</span>
            ) : (
              <span className="score-value">
                {s.score}
                <small>점</small>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default ScoreList;
