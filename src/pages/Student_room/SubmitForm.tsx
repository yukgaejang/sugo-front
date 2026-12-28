import { useEffect, useId, useRef, useState } from "react";
import {
  CAN_SUBMIT_FILE,
  CLOSED_MESSAGE,
  FILE_TOO_BIG_MESSAGE,
  GRADED_MESSAGE,
  MAX_SUBMIT_FILE_SIZE,
  MAX_SUBMIT_FILES,
  DEFAULT_SUBMISSION_TYPES,
  getMySubmission,
  openUntil,
  type Assessment,
  type SubmittedFile,
} from "../../api/room";
import { formatFullDateTime, isPastDue } from "../../utils/date";
import CancelSubmitModal from "./CancelSubmitModal";
import SubmitConfirmModal from "./SubmitConfirmModal";
import SubmissionPreview from "./SubmissionPreview";
import FileRow from "./FileRow";
import { fileKind, formatSize } from "./fileKinds";

type Props = {
  target: Assessment | null; // 제출할 수행평가 (없으면 제출 불가)
  onSubmitted: (assessmentId: number) => void;
  onCancelled: (assessmentId: number) => void; // 제출 취소 성공
  // side: 수행평가 전체 페이지 오른쪽 좁은 칸 (링크 칸이 두 줄, 위 수행평가 이름 태그 없음)
  variant?: "default" | "side";
};

const LINK_PLACEHOLDER = "Google Docs, Drive, Notion, GitHub 등의 링크를 제출하세요.";
const BOTH_PLACEHOLDER = CAN_SUBMIT_FILE
  ? "Google Docs, Drive, Notion, GitHub 등의 링크 또는 파일을 제출하세요."
  : LINK_PLACEHOLDER;
const FILE_LABEL = `파일 선택 (여러 개 가능, 최대 ${MAX_SUBMIT_FILES}개)`;
// 파일만 받는데 이 환경에서 파일 제출이 꺼져 있을 때 (실제 서버에서 파일 저장소가 준비되기 전)
const NO_FILE_MESSAGE = "파일로만 받는 수행평가인데, 지금은 파일을 낼 수 없어요. 선생님께 알려 주세요.";
// 수기(종이로 직접 냄): 첨부 없이 "제출했어요"만 누름
const PAPER_ONLY_TEXT = "선생님께 학습지를 직접 낸 뒤 [제출했어요]를 눌러 주세요.";
const PAPER_TOO_TEXT = "종이로 냈다면 비워 두고 [수기로 제출했어요]를 눌러 주세요.";

function SubmitForm({ target, onSubmitted, onCancelled, variant = "default" }: Props) {
  const [link, setLink] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [kept, setKept] = useState<SubmittedFile[]>([]); // 제출 취소 뒤 서버에 남은 파일 (그대로 다시 낼 수 있음)
  const [tooBig, setTooBig] = useState<string[]>([]); // 30MB가 넘어서 뺀 파일 이름
  const [showConfirm, setShowConfirm] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const fileInputId = useId();

  // 제출 방식: 선생님이 고른 대로 링크 칸 / 파일 칸만 보여 줌, 수기를 받으면 첨부 없이도 낼 수 있음
  const types = target?.submissionTypes ?? DEFAULT_SUBMISSION_TYPES;
  const takesLink = types.includes("LINK");
  const takesFile = types.includes("FILE");
  const showLink = takesLink;
  const showFile = takesFile && CAN_SUBMIT_FILE;
  const paper = types.includes("PAPER");
  const paperOnly = paper && !showLink && !showFile;

  // 대상이 없거나, 마감이 지났거나, 채점이 끝난 수행평가면 회색으로 전부 막음
  // (기각된 과제는 마감이 지나도 기각 후 24시간까지 다시 낼 수 있음 → openUntil)
  const closed = target !== null && isPastDue(openUntil(target));
  const locked = target === null || closed || target.graded;
  // 이미 제출했으면 입력칸 대신 제출한 내용 미리보기
  const hasSubmission = target?.submitted ?? false;
  // 마감 전, 채점 전이면 제출 대신 "제출 취소하기" (다시 내려면 취소 후 제출)
  const submitted = !locked && hasSubmission;
  const fileCount = kept.length + files.length;
  const hasContent = (showLink && link.trim() !== "") || (showFile && fileCount > 0);
  const canSubmit = !locked && !submitted && (hasContent || paper);
  const paperSubmit = paper && !hasContent; // 첨부 없이 내면 수기 제출

  // 제출 취소(임시 저장)로 서버에 남은 링크 / 파일을 입력칸에 다시 채움 → 다시 올리지 않고 바로 재제출 가능
  // (실제 서버만 해당, 남은 게 없거나 더미 데이터면 조회가 실패 → 빈 칸 그대로)
  const draftFor = !hasSubmission && !locked && target ? target.assessmentId : null;
  useEffect(() => {
    if (draftFor === null) return;
    let alive = true;
    getMySubmission(draftFor)
      .then(({ data }) => {
        if (!alive) return;
        // 받지 않는 쪽은 채우지 않음 (남은 파일은 제출할 때 서버에서 지워짐)
        if (takesLink) setLink((prev) => prev || data.link || "");
        if (takesFile) setKept(data.files.filter((f) => f.fileId !== undefined).slice(0, MAX_SUBMIT_FILES));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [draftFor, takesLink, takesFile]);

  const placeholder = closed
    ? CLOSED_MESSAGE
    : target?.graded
      ? GRADED_MESSAGE
      : showFile
        ? BOTH_PLACEHOLDER
        : LINK_PLACEHOLDER;

  // 고른 파일을 목록에 더함 (같은 파일은 한 번만, 최대 MAX_SUBMIT_FILES개)
  const addFiles = (picked: FileList | null) => {
    // 아래에서 input을 비우면 FileList도 비워져서 먼저 배열로 복사
    const all = picked ? Array.from(picked) : [];
    const list = all.filter((f) => f.size <= MAX_SUBMIT_FILE_SIZE);
    setTooBig(all.filter((f) => f.size > MAX_SUBMIT_FILE_SIZE).map((f) => f.name));
    if (list.length > 0) {
      setFiles((prev) => {
        const next = [...prev];
        for (const f of list) {
          if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
        }
        return next.slice(0, MAX_SUBMIT_FILES - kept.length);
      });
    }
    // 같은 파일을 빼고 다시 고를 수 있게 input은 비움
    if (fileInput.current) fileInput.current.value = "";
  };

  const removeFile = (index: number) => setFiles((prev) => prev.filter((_, i) => i !== index));
  const removeKept = (fileId: number | undefined) => setKept((prev) => prev.filter((f) => f.fileId !== fileId));

  const clearFiles = () => {
    setFiles([]);
    setKept([]);
    setTooBig([]);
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

      {/* 선생님이 기각했으면 사유 + 언제까지 다시 낼 수 있는지 (다시 내면 사라짐) */}
      {target?.rejected && !hasSubmission && (
        <div className="reject-notice" role="note">
          <p className="reject-notice-title">선생님이 과제를 기각했어요</p>
          <p className="reject-notice-reason">{target.rejected.reason}</p>
          <p className="reject-notice-until">
            {closed
              ? "다시 낼 수 있는 시간이 지났어요"
              : `${formatFullDateTime(target.rejected.until)}까지 다시 낼 수 있어요`}
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        {hasSubmission && target ? (
          <SubmissionPreview key={target.assessmentId} assessmentId={target.assessmentId} />
        ) : (
          <>
          {!showLink ? null : variant === "side" ? (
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

          {/* 파일 선택 (기본 input은 숨기고 영역 전체를 클릭하게) - 파일 저장소가 준비 안 된 실제 서버에서는 숨김 */}
          {showFile && (
            <>
              <input
                ref={fileInput}
                id={fileInputId}
                type="file"
                multiple
                className="file-input"
                onChange={(e) => addFiles(e.target.files)}
                disabled={locked || submitted}
              />
              {fileCount > 0 ? (
                // 고른 파일 목록 (여러 개 가능) + 아래 "파일 추가"
                <div className="file-box has-files">
                  <div className="file-list">
                    {/* 제출 취소 뒤 서버에 남은 파일 (빼면 제출할 때 서버에서 지움) */}
                    {kept.map((f) => {
                      const kind = fileKind(f.name);
                      return (
                        <FileRow
                          key={`kept-${f.fileId}`}
                          kind={kind}
                          name={f.name}
                          meta={[kind.label, formatSize(f.size), "올려 둔 파일"].filter(Boolean).join(" · ")}
                          onRemove={() => removeKept(f.fileId)}
                        />
                      );
                    })}
                    {files.map((f, i) => {
                      const kind = fileKind(f.name);
                      return (
                        <FileRow
                          key={`${f.name}-${f.size}`}
                          kind={kind}
                          name={f.name}
                          meta={`${kind.label} · ${formatSize(f.size)}`}
                          onRemove={() => removeFile(i)}
                        />
                      );
                    })}
                  </div>
                  <div className="file-list-footer">
                    {fileCount < MAX_SUBMIT_FILES ? (
                      <label htmlFor={fileInputId} className="file-add">
                        + 파일 추가
                      </label>
                    ) : (
                      <span className="file-limit">파일은 {MAX_SUBMIT_FILES}개까지 낼 수 있어요</span>
                    )}
                    <span className="file-limit">
                      {fileCount} / {MAX_SUBMIT_FILES}
                    </span>
                  </div>
                </div>
              ) : (
                <label htmlFor={fileInputId} className={`file-box ${locked || submitted ? "disabled" : ""}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M12 15V4M7 9l5-5 5 5M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {/* 파일만 받으면 링크 칸이 없어서, 막혔을 때 이유를 여기에 */}
                  {!showLink && locked ? placeholder : FILE_LABEL}
                </label>
              )}
              {tooBig.length > 0 && (
                <p className="file-skip" role="alert">
                  {FILE_TOO_BIG_MESSAGE} (뺀 파일: {tooBig.join(", ")})
                </p>
              )}
            </>
          )}
          {paperOnly ? (
            <div className={`paper-notice ${locked ? "disabled" : ""}`}>
              <p className="paper-notice-title">종이로 직접 내는 수행평가예요</p>
              <p className="paper-notice-text">{locked ? placeholder : PAPER_ONLY_TEXT}</p>
            </div>
          ) : (
            paper && !locked && <p className="paper-hint">{PAPER_TOO_TEXT}</p>
          )}
          {!showLink && !showFile && !paper && <p className="file-skip">{locked ? placeholder : NO_FILE_MESSAGE}</p>}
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
            {paperSubmit && !locked ? (paperOnly ? "제출했어요" : "수기로 제출했어요") : "제출하기"}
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
          link={showLink ? link.trim() : ""}
          files={showFile ? files : []}
          keptFiles={showFile ? kept : []}
          paper={paperSubmit}
          onDone={() => {
            onSubmitted(target.assessmentId);
            setLink("");
            clearFiles();
          }}
          onClose={() => setShowConfirm(false)}
        />
      )}
    </section>
  );
}

export default SubmitForm;
