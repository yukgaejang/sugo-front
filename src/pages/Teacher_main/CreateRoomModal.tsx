import { useState } from "react";
import { createRoom, type TeacherRoom } from "../../api/teacher";
import { useModal } from "../../hooks/useModal";
import { getErrorMessage } from "../../utils/error";

const GRADES = [1, 2, 3];

type Props = {
  onCreated: (room: TeacherRoom) => void; // 만들어지면 바로 목록에 추가
  onClose: () => void;
};

function CreateRoomModal({ onCreated, onClose }: Props) {
  const [grade, setGrade] = useState<number | null>(null);
  const [classNum, setClassNum] = useState("");
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<TeacherRoom | null>(null);
  const [copied, setCopied] = useState(false);

  const { handleOverlayClick } = useModal(onClose, !loading);

  const classNumber = Number(classNum);
  const canSubmit =
    grade !== null && Number.isInteger(classNumber) && classNumber > 0 && subject.trim() !== "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || loading) return;

    setLoading(true);
    setError("");
    try {
      const res = await createRoom({ grade, classNum: classNumber, subject: subject.trim() });
      setCreated(res.data);
      onCreated(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "방을 만들지 못했습니다"));
    } finally {
      setLoading(false);
    }
  };

  const copyCode = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.inviteCode);
      setCopied(true);
    } catch {
      setError("복사하지 못했습니다. 코드를 직접 적어주세요");
    }
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-title"
        onClick={(e) => e.stopPropagation()}
      >
        {!created && (
          <button
            type="button"
            className="modal-back"
            onClick={onClose}
            disabled={loading}
            aria-label="닫기"
          >
            <svg width="10" height="16" viewBox="0 0 10 16" fill="none">
              <path d="M8 2L2 8l6 6" stroke="#000000" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}

        {created ? (
          /* 만들기 완료: 초대 코드 안내 */
          <>
            <h2 id="create-title" className="modal-title">방이 만들어졌어요</h2>
            <p className="created-room-name">{created.title}</p>

            <p className="modal-label">초대 코드</p>
            <div className="invite-code-box">
              <span className="invite-code">{created.inviteCode}</span>
              <button type="button" className="copy-button" onClick={copyCode}>
                {copied ? "복사됨" : "복사"}
              </button>
            </div>
            <p className={`code-message ${error ? "error" : ""}`}>
              {error || "학생들에게 이 코드를 알려주세요"}
            </p>

            <button type="button" className="join-button" onClick={onClose}>
              확인
            </button>
          </>
        ) : (
          /* 입력 */
          <>
            <h2 id="create-title" className="modal-title">방 만들기</h2>

            <form onSubmit={handleSubmit} noValidate>
              <p className="modal-label">학년</p>
              <div className="grade-options" role="radiogroup" aria-label="학년">
                {GRADES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={grade === g}
                    className={`grade-option ${grade === g ? "selected" : ""}`}
                    onClick={() => setGrade(g)}
                  >
                    {g}학년
                  </button>
                ))}
              </div>

              <label htmlFor="class-num" className="modal-label">반</label>
              <input
                id="class-num"
                className="modal-underline-input"
                type="text"
                inputMode="numeric"
                placeholder="반을 숫자로 입력하세요 (예: 3)"
                value={classNum}
                onChange={(e) => setClassNum(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
              />

              <label htmlFor="room-subject" className="modal-label">과목명</label>
              <input
                id="room-subject"
                className="modal-underline-input"
                type="text"
                placeholder="과목명을 입력하세요 (예: 역사)"
                maxLength={20}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />

              <p className="code-message error">{error}</p>

              <button type="submit" className="join-button" disabled={!canSubmit || loading}>
                {loading ? "만드는 중..." : "만들기"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default CreateRoomModal;
