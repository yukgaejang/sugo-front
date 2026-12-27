import { useEffect, useState } from "react";
import { createRoom, type TeacherRoom } from "../../api/teacher";
import { classLabel } from "../../utils/roomName";
import { useModal } from "../../hooks/useModal";
import { getErrorMessage } from "../../utils/error";
import { ApiError } from "../../api/client";
import arrowLeftIcon from "../../assets/arrow-left.svg";
import copyDoneIcon from "../../assets/copy-done.svg";
import "../../components/common/roomModal.css";

const GRADES = [1, 2, 3];
const CLASSES = [1, 2, 3, 4];

// 반은 여러 개 고를 수 있음: 하나면 그 반 방, 두 개 이상이면 같이 듣는 과목 → 방 하나 ("2학년 1·2반 역사")
// (반마다 따로 만들고 싶으면 한 반씩 만들면 됨)

// 같은 반·과목 방이 이미 있으면 (내 목록에서 미리 확인 + 서버가 409로 거절해도 같은 문구)
const DUPLICATE_MESSAGE = "이미 같은 반·과목의 방이 있어요";

type Props = {
  existingTitles: string[]; // 내 방 이름들 ("2학년 1반 역사") → 같은 이름이면 만들기 전에 막음
  onCreated: (room: TeacherRoom) => void; // 만들어지면 바로 목록에 추가
  onClose: () => void;
};

function CreateRoomModal({ existingTitles, onCreated, onClose }: Props) {
  const [grade, setGrade] = useState<number | null>(null);
  const [classNums, setClassNums] = useState<number[]>([]); // 고른 반 (작은 반부터)
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<TeacherRoom | null>(null);
  const [copied, setCopied] = useState(false);

  const { handleOverlayClick } = useModal(onClose, !loading);

  // 만들어질 방 이름 (반 / 과목을 다 골랐을 때만)
  const roomName = grade !== null && classNums.length > 0 && subject.trim() !== "" ? `${classLabel(grade, classNums)} ${subject.trim()}` : null;
  const duplicate = roomName !== null && existingTitles.includes(roomName);
  const canSubmit = roomName !== null && !duplicate;

  const toggleClass = (c: number) =>
    setClassNums((prev) => (prev.includes(c) ? prev.filter((n) => n !== c) : [...prev, c].sort((a, b) => a - b)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || grade === null || loading) return;

    setLoading(true);
    setError("");
    try {
      const res = await createRoom({ grade, classNums, subject: subject.trim() });
      setCreated(res.data);
      onCreated(res.data);
    } catch (err) {
      // 409: 다른 탭에서 방금 만들었거나 목록에 없던 같은 방 (서버 문구가 없으면 같은 안내)
      if (err instanceof ApiError && err.status === 409) setError(err.message && !err.message.startsWith("요청 실패") ? err.message : DUPLICATE_MESSAGE);
      else setError(getErrorMessage(err, "방을 만들지 못했습니다"));
    } finally {
      setLoading(false);
    }
  };

  // 복사 완료 아이콘은 2초 뒤 다시 "코드 복사하기"로 (다시 복사할 수 있게)
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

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
    <div className="modal-overlay room-modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal room-modal create-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-back"
          onClick={onClose}
          disabled={loading}
          aria-label="닫기"
        >
          <img src={arrowLeftIcon} alt="" />
        </button>

        {created ? (
          /* 만들기 완료: 클래스명 + 초대 코드 */
          <>
            <h2 id="create-title" className="modal-title">방 만들기</h2>

            <p className="modal-label">클래스명</p>
            <p className="created-class-name">{created.title}</p>

            <p className="created-share-hint">아래 코드를 학생들에게 공유하세요</p>
            <div className="created-code-box">
              <span>{created.inviteCode}</span>
            </div>

            {error && <p className="created-error">{error}</p>}

            <button
              type="button"
              className="copy-code-button"
              onClick={copyCode}
              aria-label={copied ? "복사됨" : "코드 복사하기"}
            >
              {copied ? <img src={copyDoneIcon} alt="" /> : "코드 복사하기"}
            </button>

            <button type="button" className="join-button" onClick={onClose}>
              완료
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

              <p className="modal-label">
                반 <span className="modal-label-hint">두 반이 같이 듣는 과목이면 여러 개 골라 주세요</span>
              </p>
              <div className="grade-options" role="group" aria-label="반 (여러 개 고를 수 있음)">
                {CLASSES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="checkbox"
                    aria-checked={classNums.includes(c)}
                    className={`grade-option ${classNums.includes(c) ? "selected" : ""}`}
                    onClick={() => toggleClass(c)}
                  >
                    {c}반
                  </button>
                ))}
              </div>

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

              {/* 만들어질 이름 미리보기 (두 반 이상일 때만, 한 방으로 만들어진다는 걸 알 수 있게) */}
              {grade !== null && classNums.length > 1 && (
                <p className="create-preview">
                  <strong>{classLabel(grade, classNums)} {subject.trim() || "과목"}</strong> 방 하나로 만들어져요
                </p>
              )}

              <p className="code-message error">{duplicate ? DUPLICATE_MESSAGE : error}</p>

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
