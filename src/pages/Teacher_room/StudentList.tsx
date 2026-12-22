import { useState } from "react";
import { getRoomStudents, type SubmitStatus, type TeacherAssessment } from "../../api/teacher";
import { useApi } from "../../hooks/useApi";
import { formatShort, isPastDue, toKey } from "../../utils/date";

// 선생님 방 오른쪽 아래: 방에 들어온 학생 목록 + 고른 수행평가의 제출 / 미제출
// - 학생 목록은 따로 불러옴 (못 받아와도 수행평가 / Q&A는 그대로 보이게)
// - 진행 중인 수행평가가 있으면 위에서 하나 골라 그 수행평가의 제출 상태를 보여줌 (처음엔 마감이 가장 빠른 것)

// UNKNOWN: 서버 응답에 그 수행평가가 아예 없음 (화면의 진행 중 기준과 서버 기준이 어긋난 경우 등)
//          → 낸 학생을 "미제출"로 잘못 보이지 않게 "-"로 따로 표시
const STATUS_LABEL: Record<"SUBMITTED" | "DRAFT" | "NONE" | "UNKNOWN", string> = {
  SUBMITTED: "제출",
  DRAFT: "작성 중",
  NONE: "미제출",
  UNKNOWN: "-",
};

type Props = {
  roomId: number;
  assessments: TeacherAssessment[];
};

function StudentList({ roomId, assessments }: Props) {
  const { data: students, error, reload } = useApi(async () => (await getRoomStudents(roomId)).data, [roomId]);

  // 제출 상태를 볼 수 있는 수행평가 = 진행 중인 것, 마감 빠른 순 (서버 submissions와 같은 기준)
  const open = assessments
    .filter((a) => !isPastDue(a.dueAt))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const [pickedId, setPickedId] = useState<number | null>(null);
  const picked = open.find((a) => a.assessmentId === pickedId) ?? open[0];

  // 서버가 null로 알려 주면 미제출, 그 수행평가 항목이 아예 없으면 모름(UNKNOWN)
  const statusOf = (submissions: { assessmentId: number; status: SubmitStatus }[]) => {
    const entry = submissions.find((s) => s.assessmentId === picked?.assessmentId);
    if (!entry) return "UNKNOWN";
    return entry.status ?? "NONE";
  };
  const submittedCount = students?.filter((s) => statusOf(s.submissions) === "SUBMITTED").length ?? 0;

  return (
    <section className="card student-list-card">
      <div className="student-list-head">
        <h2 className="student-list-title">학생 목록</h2>
        {students && <span className="student-list-count">{students.length}명</span>}
      </div>

      {/* 어떤 수행평가의 제출 상태를 볼지 + 제출 수 */}
      {picked && students && students.length > 0 && (
        <div className="student-list-filter">
          <select
            className="student-list-select"
            value={picked.assessmentId}
            onChange={(e) => setPickedId(Number(e.target.value))}
            aria-label="제출 상태를 볼 수행평가"
          >
            {open.map((a) => (
              <option key={a.assessmentId} value={a.assessmentId}>
                {a.title} ({formatShort(toKey(new Date(a.dueAt)))} 마감)
              </option>
            ))}
          </select>
          <span className="student-list-summary">
            제출 {submittedCount} / {students.length}
          </span>
        </div>
      )}

      {error ? (
        <div className="student-list-message">
          <p className="inline-error" role="alert">
            {error}
          </p>
          <button type="button" className="student-list-retry" onClick={reload}>
            다시 시도
          </button>
        </div>
      ) : !students ? (
        <p className="student-list-message">불러오는 중...</p>
      ) : students.length === 0 ? (
        <p className="student-list-message">아직 들어온 학생이 없어요. 초대 코드를 알려주세요.</p>
      ) : (
        <ul className="student-list">
          {students.map((s) => {
            const status = statusOf(s.submissions);
            return (
              <li key={s.studentId} className="student-row">
                <span className="student-name">{s.name}</span>
                {/* 진행 중인 수행평가가 없으면 상태 대신 이메일 */}
                {picked ? (
                  <span
                    className={`student-status ${status.toLowerCase()}`}
                    title={status === "UNKNOWN" ? "제출 정보를 받지 못했어요" : undefined}
                  >
                    {STATUS_LABEL[status]}
                  </span>
                ) : (
                  s.email && <span className="student-email">{s.email}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default StudentList;
