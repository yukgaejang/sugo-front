import type { Submission } from "../../api/teacher";
import { openSubmissionFile } from "../../api/serverCommon";
import { getErrorMessage } from "../../utils/error";

// 학생 제출물: 링크 + 파일들을 한 줄씩 (주소가 있으면 새 창으로 열기), 첨부가 없으면 "수기 제출"
function SubmissionItems({ submission }: { submission: Submission }) {
  // 링크도 파일도 없으면 수기 제출 (종이로 직접 냄 - 서버는 수기를 받는 수행평가만 이렇게 받음)
  if (!submission.link && submission.files.length === 0) {
    return <span className="submission-item paper-badge">수기 제출</span>;
  }
  return (
    <>
      {submission.link && (
        <span className="submission-item">
          <a href={submission.link} target="_blank" rel="noopener noreferrer">
            {submission.link}
          </a>
        </span>
      )}
      {submission.files.map((f, i) => (
        <span key={`${f.name}-${i}`} className="submission-item">
          {f.url ? (
            <a href={f.url} target="_blank" rel="noopener noreferrer">
              {f.name}
            </a>
          ) : f.fileId !== undefined ? (
            // 실제 서버 파일: 누를 때 내려받기 주소를 받아서 엶
            <button
              type="button"
              className="link-button"
              title={f.name}
              onClick={() =>
                openSubmissionFile(f.fileId!).catch((e) => alert(getErrorMessage(e, "파일을 열지 못했어요")))
              }
            >
              {f.name}
            </button>
          ) : (
            <span className="file-text">{f.name}</span>
          )}
        </span>
      ))}
    </>
  );
}

export default SubmissionItems;
