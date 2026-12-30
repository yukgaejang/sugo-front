import { getMySubmission, type MySubmission, type SubmittedFile } from "../../api/room";
import { openSubmissionFile } from "../../api/serverCommon";
import { getErrorMessage } from "../../utils/error";
import { useApi } from "../../hooks/useApi";
import FileRow from "./FileRow";
import { fileKind, formatSize, linkKind, safeUrl } from "./fileKinds";

// 파일 "다운로드": 더미 데이터는 저장된 주소, 실제 서버는 누를 때 주소를 받아서 엶
const fileAction = (f: SubmittedFile) => {
  if (f.url) return { href: f.url, text: "다운로드", download: f.name };
  if (f.fileId === undefined) return undefined;
  const fileId = f.fileId;
  return {
    text: "다운로드",
    onClick: () => {
      openSubmissionFile(fileId).catch((e) => alert(getErrorMessage(e, "파일을 열지 못했어요")));
    },
  };
};

// 제출한 내용 (제출하기 칸에서 입력칸 대신) - 내용을 띄우지 않고 어떤 파일 / 사이트인지만 한 줄씩
//   [PDF] 보고서.pdf          다운로드
//         PDF 문서 · 1.2MB
function PreviewBody({ submission }: { submission: MySubmission }) {
  const { files, link } = submission;
  const url = link ? safeUrl(link) : null;

  // 첨부 없이 낸 건 수기 제출 (서버는 수기를 받는 수행평가만 이렇게 받음)
  if (files.length === 0 && !link) return <p className="preview-message">수기로 제출했어요 (종이로 직접 냄)</p>;

  return (
    <>
      {link && (
        <FileRow
          kind={linkKind(url)}
          name={link}
          meta={linkKind(url).label}
          action={url ? { href: url.href, text: "열기" } : undefined}
        />
      )}
      {files.map((f, i) => {
        const kind = fileKind(f.name);
        return (
          <FileRow
            key={`${f.name}-${i}`}
            kind={kind}
            name={f.name}
            meta={[kind.label, formatSize(f.size)].filter(Boolean).join(" · ")}
            action={fileAction(f)}
          />
        );
      })}
    </>
  );
}

function SubmissionPreview({ assessmentId }: { assessmentId: number }) {
  const { data, error, reload } = useApi(async () => (await getMySubmission(assessmentId)).data, [assessmentId]);

  return (
    <div className="submission-preview">
      {data ? (
        <>
          {(data.link || data.files.length > 0) && (
            <p className="file-count">
              제출한 {[data.link && "링크 1개", data.files.length > 0 && `파일 ${data.files.length}개`].filter(Boolean).join(" · ")}
            </p>
          )}
          <div className="file-list">
            <PreviewBody submission={data} />
          </div>
        </>
      ) : error ? (
        <p className="preview-message">
          제출한 내용을 불러오지 못했어요
          <button type="button" className="preview-retry" onClick={reload}>
            다시 시도
          </button>
        </p>
      ) : (
        <p className="preview-message">제출한 내용을 불러오는 중...</p>
      )}
    </div>
  );
}

export default SubmissionPreview;
