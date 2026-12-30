import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import GradeModal from "./GradeModal";
import RejectModal from "./RejectModal";
import { getAssessment, getSubmissions, type Submission } from "../../api/teacher";
import { useApi } from "../../hooks/useApi";
import { formatDateTime, formatFullDateTime } from "../../utils/date";
import "../Teacher_room/teacherRoom.css";
import "./grading.css";
import SubmissionItems from "./SubmissionItems";

function Grading() {
  const assessmentId = Number(useParams().assessmentId);
  const [gradingId, setGradingId] = useState<number | null>(null); // 채점 팝업을 연 제출물
  const [rejectingId, setRejectingId] = useState<number | null>(null); // 기각 팝업을 연 제출물
  // "OOO 과제를 기각했어요" (잠깐 보였다 사라짐)
  // - id: 같은 문구가 연달아 떠도 매번 3초를 새로 셈
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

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
  const rejecting = submissions.find((s) => s.submissionId === rejectingId) ?? null;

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

  // 기각하면 학생 과제가 임시 저장으로 돌아가서 제출 목록에서 빠짐
  const handleRejected = (submissionId: number) => {
    const name = submissions.find((s) => s.submissionId === submissionId)?.studentName ?? "";
    setData((prev) => ({ ...prev, submissions: prev.submissions.filter((s) => s.submissionId !== submissionId) }));
    setRejectingId(null);
    setToast({ id: Date.now(), text: `${name} 과제를 기각했어요. 학생에게 사유를 보냈어요` });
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
                        <SubmissionItems submission={s} />
                      </td>
                      <td className="date-cell">{formatFullDateTime(s.submittedAt)}</td>
                      <td className="score-col">
                        {/* 채점 전이면 기각도 할 수 있음 (채점한 과제는 서버가 기각을 막음) */}
                        {s.score === null && (
                          <button
                            type="button"
                            className="reject-button"
                            onClick={() => setRejectingId(s.submissionId)}
                            aria-label={`${s.studentName} 과제 기각`}
                          >
                            기각하기
                          </button>
                        )}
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

      {rejecting && (
        <RejectModal
          key={rejecting.submissionId}
          submission={rejecting}
          onRejected={handleRejected}
          onClose={() => setRejectingId(null)}
        />
      )}

      {toast && (
        <p key={toast.id} className="grading-toast" role="status">
          {toast.text}
        </p>
      )}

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
