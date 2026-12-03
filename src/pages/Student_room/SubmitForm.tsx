import { useRef, useState } from "react";
import { CAN_SUBMIT_FILE, CLOSED_MESSAGE, GRADED_MESSAGE, type Assessment } from "../../api/room";
import { daysUntil } from "../../utils/date";
import CancelSubmitModal from "./CancelSubmitModal";
import SubmitConfirmModal from "./SubmitConfirmModal";
import SubmissionPreview from "./SubmissionPreview";

type Props = {
  target: Assessment | null; // 제출할 수행평가 (없으면 제출 불가)
  onSubmitted: (assessmentId: number) => void;
  onCancelled: (assessmentId: number) => void; // 제출 취소 성공
  // side: 수행평가 전체 페이지 오른쪽 좁은 칸 (링크 칸이 두 줄, 위 수행평가 이름 태그 없음)
  variant?: "default" | "side";
};

const DEFAULT_PLACEHOLDER = CAN_SUBMIT_FILE
  ? "Google Docs, Drive, Notion, GitHub 등의 링크 또는 파일을 제출하세요."
  : "Google Docs, Drive, Notion, GitHub 등의 링크를 제출하세요.";

function SubmitForm({ target, onSubmitted, onCancelled, variant = "default" }: Props) {
  const [link, setLink] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // 대상이 없거나, 마감이 지났거나, 채점이 끝난 수행평가면 회색으로 전부 막음
  const closed = target !== null && daysUntil(target.dueAt) < 0;
  const locked = target === null || closed || target.graded;
  // 이미 제출했으면 입력칸 대신 제출한 내용 미리보기
  const hasSubmission = target?.submitted ?? false;
  // 마감 전, 채점 전이면 제출 대신 "제출 취소하기" (다시 내려면 취소 후 제출)
  const submitted = !locked && hasSubmission;
  const canSubmit = !locked && !submitted && (link.trim() !== "" || file !== null);

  const placeholder = closed ? CLOSED_MESSAGE : target?.graded ? GRADED_MESSAGE : DEFAULT_PLACEHOLDER;

  const clearFile = () => {
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSubmit) setShowConfirm(true);
  };

  return (
    <section className={`card submit-card ${variant === "side" ? "submit-side" : ""} ${locked ? "locked" : ""}`}>
      <div className="submit-header">
        <h2 className="card-title">제출하기</h2>
        {target && variant === "default" && (
          <span className="submit-target">
            {target.title}
            {closed ? " · 마감" : target.graded ? " · 채점 완료" : submitted && " · 제출 완료"}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate>
        {hasSubmission && target ? (
          <SubmissionPreview key={target.assessmentId} assessmentId={target.assessmentId} />
        ) : (
          <>
          {variant === "side" ? (
            // 좁은 칸이라 안내 문구가 두 줄로 보이게 textarea (줄바꿈은 막음)
            <textarea
              className="submit-link"
              rows={2}
              placeholder={placeholder}
              value={link}
              onChange={(e) => setLink(e.target.value.replace(/\s*\n\s*/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (canSubmit) setShowConfirm(true);
                }
              }}
              disabled={locked || submitted}
              aria-label="제출할 링크"
            />
          ) : (
            <input
              type="url"
              className="submit-link"
              placeholder={placeholder}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              disabled={locked || submitted}
            />
          )}

          {/* 파일 선택 (기본 input은 숨기고 영역 전체를 클릭하게) - 실제 서버는 링크만 받아서 숨김 */}
          {CAN_SUBMIT_FILE && (
            <>
              <input
                ref={fileInput}
                id="submit-file"
                type="file"
                className="file-input"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                disabled={locked || submitted}
              />
              {file ? (
                <div className="file-box selected">
                  <span className="file-name">{file.name}</span>
                  <button type="button" className="file-remove" onClick={clearFile} aria-label="파일 빼기">
                    ✕
                  </button>
                </div>
              ) : (
                <label htmlFor="submit-file" className={`file-box ${locked || submitted ? "disabled" : ""}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M12 15V4M7 9l5-5 5 5M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  파일 선택
                </label>
              )}
            </>
          )}
          </>
        )}

        {submitted ? (
          <button type="button" className="submit-button cancel-submit" onClick={() => setShowCancel(true)}>
            제출 취소하기
          </button>
        ) : hasSubmission ? (
          // 제출은 했지만 마감 / 채점이 끝나서 취소할 수 없음
          <button type="button" className="submit-button" disabled>
            {closed ? "마감된 수행평가예요" : "채점이 끝났어요"}
          </button>
        ) : (
          <button type="submit" className="submit-button" disabled={!canSubmit}>
            제출하기
          </button>
        )}
      </form>

      {showCancel && target && (
        <CancelSubmitModal
          target={target}
          onDone={() => onCancelled(target.assessmentId)}
          onClose={() => setShowCancel(false)}
        />
      )}

      {showConfirm && target && (
        <SubmitConfirmModal
          target={target}
          link={link.trim()}
          file={file}
          onDone={() => {
            onSubmitted(target.assessmentId);
            setLink("");
            clearFile();
          }}
          onClose={() => setShowConfirm(false)}
        />
      )}
    </section>
  );
}

export default SubmitForm;
