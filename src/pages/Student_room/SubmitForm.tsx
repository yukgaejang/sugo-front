import { useRef, useState } from "react";
import { CAN_SUBMIT_FILE, GRADED_MESSAGE, type Assessment } from "../../api/room";
import SubmitConfirmModal from "./SubmitConfirmModal";

type Props = {
  target: Assessment | null; // 제출할 수행평가 (없으면 제출 불가)
  onSubmitted: (assessmentId: number) => void;
};

function SubmitForm({ target, onSubmitted }: Props) {
  const [link, setLink] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // 대상이 없거나 이미 채점된 수행평가면 입력 / 제출 막음 (채점 후엔 다시 제출 불가)
  const locked = target === null || target.graded;
  const canSubmit = !locked && (link.trim() !== "" || file !== null);

  const clearFile = () => {
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSubmit) setShowConfirm(true);
  };

  return (
    <section className="card submit-card">
      <div className="submit-header">
        <h2 className="card-title">제출하기</h2>
        {target && (
          <span className="submit-target">
            {target.title}
            {target.graded ? " · 채점 완료" : target.submitted && " · 다시 제출"}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <input
          type="url"
          className="submit-link"
          placeholder={
            target?.graded
              ? GRADED_MESSAGE
              : CAN_SUBMIT_FILE
                ? "Google Docs, Drive, Notion, GitHub 등의 링크 또는 파일을 제출하세요."
                : "Google Docs, Drive, Notion, GitHub 등의 링크를 제출하세요."
          }
          value={link}
          onChange={(e) => setLink(e.target.value)}
          disabled={locked}
        />

        {/* 파일 선택 (기본 input은 숨기고 영역 전체를 클릭하게) - 실제 서버는 링크만 받아서 숨김 */}
        {CAN_SUBMIT_FILE && (
          <>
            <input
              ref={fileInput}
              id="submit-file"
              type="file"
              className="file-input"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              disabled={locked}
            />
            {file ? (
              <div className="file-box selected">
                <span className="file-name">{file.name}</span>
                <button type="button" className="file-remove" onClick={clearFile} aria-label="파일 빼기">
                  ✕
                </button>
              </div>
            ) : (
              <label htmlFor="submit-file" className={`file-box ${locked ? "disabled" : ""}`}>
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

        <button type="submit" className="submit-button" disabled={!canSubmit}>
          제출하기
        </button>
      </form>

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
