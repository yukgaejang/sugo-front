import { useState } from "react";
import { useParams } from "react-router-dom";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import GradeModal from "./GradeModal";
import { getAssessment, getSubmissions, type Submission } from "../../api/teacher";
import { useApi } from "../../hooks/useApi";
import { formatDateTime, formatFullDateTime } from "../../utils/date";
import "../Student_main/studentMain.css";
import "../Student_room/studentRoom.css";
import "../Teacher_room/teacherRoom.css";
import "./grading.css";

function Grading() {
  const assessmentId = Number(useParams().assessmentId);
  const [gradingId, setGradingId] = useState<number | null>(null); // 채점 팝업을 연 제출물

  // 수행평가 정보 / 제출물 목록
  const { data, error, reload, setData } = useApi(async () => {
    const [assessmentRes, submissionRes] = await Promise.all([
      getAssessment(assessmentId),
      getSubmissions(assessmentId),
    ]);
    return { assessment: assessmentRes.data, submissions: submissionRes.data };
  }, [assessmentId]);

  if (!data) {
    return (
      <div className="student-page">
        <Header homePath="/teacher" />
        <PageStatus error={error} onRetry={reload} homePath="/teacher" />
      </div>
    );
  }

  const { assessment, submissions } = data;
  const gradedCount = submissions.filter((s) => s.score !== null).length;
  const allGraded = submissions.length > 0 && gradedCount === submissions.length;
  const grading = submissions.find((s) => s.submissionId === gradingId) ?? null;

  // 다음으로 채점할 제출물 (현재 다음 순서부터 찾고, 없으면 처음부터)
  const nextUngraded = (afterId: number, list: Submission[]) => {
    const index = list.findIndex((s) => s.submissionId === afterId);
    const ordered = [...list.slice(index + 1), ...list.slice(0, index)];
    return ordered.find((s) => s.score === null) ?? null;
  };

  const handleSaved = (saved: Submission, goNext: boolean) => {
    const updated = submissions.map((s) => (s.submissionId === saved.submissionId ? saved : s));
    setData((prev) => ({ ...prev, submissions: updated }));
    setGradingId(goNext ? (nextUngraded(saved.submissionId, updated)?.submissionId ?? null) : null);
  };

  return (
    <div className="student-page">
      <Header homePath="/teacher" />

      <main className="room-page grading-page fit-screen">
        <div className="room-title">
          <h1>{assessment.title} 채점</h1>
          <p>
            {assessment.subject} {assessment.className} {formatDateTime(assessment.dueAt)} 마감
          </p>
        </div>

        <div className="grading-stat card">
          <p>채점 완료</p>
          <strong className={allGraded ? "done" : ""}>
            {gradedCount} / {submissions.length}
          </strong>
          <span>
            제출 {submissions.length} / {assessment.totalCount}명
          </span>
        </div>

        <section className="card grading-table-card">
          <div className="grading-table-wrap">
            <table className="grading-table">
              <thead>
                <tr>
                  <th>이름</th>
                  <th>제출 파일 또는 링크</th>
                  <th>제출일시</th>
                  <th className="score-col">점수</th>
                </tr>
              </thead>

              {submissions.length > 0 && (
                <tbody>
                  {submissions.map((s) => (
                    <tr key={s.submissionId}>
                      <td>{s.studentName}</td>
                      <td className="submission-cell">
                        {s.link ? (
                          <a href={s.link} target="_blank" rel="noopener noreferrer">
                            {s.link}
                          </a>
                        ) : s.fileUrl ? (
                          <a href={s.fileUrl} target="_blank" rel="noopener noreferrer">
                            {s.fileName}
                          </a>
                        ) : (
                          <span className="file-text">{s.fileName}</span>
                        )}
                      </td>
                      <td className="date-cell">{formatFullDateTime(s.submittedAt)}</td>
                      <td className="score-col">
                        <button
                          type="button"
                          className={s.score === null ? "grade-button" : "score-button"}
                          onClick={() => setGradingId(s.submissionId)}
                          aria-label={`${s.studentName} 채점`}
                        >
                          {s.score === null ? "채점하기" : s.score}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>

          {submissions.length === 0 && (
            <div className="empty-state grading-empty">
              <svg width="90" height="90" viewBox="0 0 90 90" fill="none" aria-hidden="true">
                <circle cx="45" cy="45" r="42" stroke="#C4C4C4" strokeWidth="3.5" />
                <path d="M45 20v26l14 14" stroke="#C4C4C4" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p>아직 제출한 학생이 없어요</p>
            </div>
          )}
        </section>
      </main>

      {grading && (
        <GradeModal
          key={grading.submissionId}
          submission={grading}
          hasNext={nextUngraded(grading.submissionId, submissions) !== null}
          onSaved={handleSaved}
          onClose={() => setGradingId(null)}
        />
      )}
    </div>
  );
}

export default Grading;
