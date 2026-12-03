import { useEffect, useState } from "react";
import { getMySubmission, type MySubmission } from "../../api/room";
import { useApi } from "../../hooks/useApi";

/* =========================================================
   제출한 내용 미리보기 (제출하기 칸에서 링크 / 파일 이름 대신)
   - 파일: 이미지 / PDF / 동영상은 바로 보여주고, 그 밖의 파일은 아이콘 + 이름
   - 링크: Google 문서·스프레드시트·프레젠테이션·Drive 파일, YouTube는 안에서 바로 보여줌
           (Notion / GitHub 등은 다른 사이트 안에 띄우는 걸 막아서 사이트 카드로)
========================================================= */

type FileKind = "image" | "pdf" | "video" | "other";

const extOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

const fileKind = (name: string): FileKind => {
  const ext = extOf(name);
  if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "avif"].includes(ext)) return "image";
  if (ext === "pdf") return "pdf";
  if (["mp4", "webm", "ogg", "mov"].includes(ext)) return "video";
  return "other";
};

// http(s) 주소만 링크로 씀 (javascript: 같은 주소는 무시)
const safeUrl = (link: string) => {
  try {
    const url = new URL(link);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
};

// 사이트 안에 띄울 수 있는 링크면 미리보기 주소로 바꿈 (아니면 null)
const embedUrl = (url: URL) => {
  const host = url.hostname.replace(/^www\./, "");

  if (host === "docs.google.com") {
    const m = url.pathname.match(/^\/(document|spreadsheets|presentation)\/d\/([\w-]+)/);
    if (m) return `https://docs.google.com/${m[1]}/d/${m[2]}/preview`;
  }
  if (host === "drive.google.com") {
    const m = url.pathname.match(/^\/file\/d\/([\w-]+)/);
    if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  }
  if (host === "youtube.com" || host === "m.youtube.com") {
    const id = url.searchParams.get("v");
    if (id && /^[\w-]+$/.test(id)) return `https://www.youtube.com/embed/${id}`;
  }
  if (host === "youtu.be") {
    const id = url.pathname.slice(1);
    if (/^[\w-]+$/.test(id)) return `https://www.youtube.com/embed/${id}`;
  }
  return null;
};

// 사이트 카드에 보일 이름
const siteName = (url: URL) => {
  const host = url.hostname.replace(/^www\./, "");
  if (host.endsWith("notion.so") || host.endsWith("notion.site")) return "Notion";
  if (host === "github.com") return "GitHub";
  if (host.endsWith("google.com")) return "Google";
  if (host.endsWith("canva.com")) return "Canva";
  if (host.endsWith("figma.com")) return "Figma";
  return host;
};

// 더미 파일(data: 주소)은 iframe / 새 창에서 막히는 브라우저가 있어서 임시 blob 주소로 바꿔서 씀
function useViewableUrl(fileUrl: string | null) {
  const [blobUrl, setBlobUrl] = useState<{ from: string; url: string } | null>(null);

  useEffect(() => {
    if (!fileUrl?.startsWith("data:")) return;

    let made: string | null = null;
    let ignore = false;
    fetch(fileUrl)
      .then((res) => res.blob())
      .then((blob) => {
        if (ignore) return;
        made = URL.createObjectURL(blob);
        setBlobUrl({ from: fileUrl, url: made });
      })
      .catch(() => {});

    return () => {
      ignore = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [fileUrl]);

  if (!fileUrl) return null;
  if (!fileUrl.startsWith("data:")) return fileUrl;
  return blobUrl?.from === fileUrl ? blobUrl.url : null;
}

function FilePreview({ name, fileUrl }: { name: string; fileUrl: string | null }) {
  const url = useViewableUrl(fileUrl);
  const kind = fileKind(name);

  let view;
  if (url && kind === "image") view = <img src={url} alt={name} />;
  else if (url && kind === "pdf") view = <iframe src={url} title={name} />;
  else if (url && kind === "video") view = <video src={url} controls />;
  else
    view = (
      <div className="preview-file-icon" aria-hidden="true">
        <svg width="44" height="54" viewBox="0 0 44 54" fill="none">
          <path d="M4 4h24l12 12v34H4z" fill="#FFFFFF" stroke="#D9CFB4" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M28 4v12h12" stroke="#D9CFB4" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
        <span>{extOf(name).toUpperCase() || "FILE"}</span>
      </div>
    );

  return (
    <>
      <div className={`preview-view ${kind === "other" || !url ? "preview-view-icon" : ""}`}>{view}</div>
      <div className="preview-footer">
        <span className="preview-name" title={name}>
          {name}
        </span>
        {url && (
          <a className="preview-open" href={url} download={name}>
            내려받기
          </a>
        )}
      </div>
    </>
  );
}

function LinkPreview({ link }: { link: string }) {
  const url = safeUrl(link);
  const embed = url && embedUrl(url);

  return (
    <>
      {embed ? (
        <div className="preview-view">
          <iframe src={embed} title="제출한 링크 미리보기" allow="fullscreen" />
        </div>
      ) : (
        <div className="preview-view preview-view-icon">
          <div className="preview-site">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="9" stroke="#D9CFB4" strokeWidth="1.6" />
              <path d="M3 12h18M12 3c2.5 2.7 3.6 5.7 3.6 9s-1.1 6.3-3.6 9c-2.5-2.7-3.6-5.7-3.6-9S9.5 5.7 12 3z" stroke="#D9CFB4" strokeWidth="1.6" />
            </svg>
            <strong>{url ? siteName(url) : "링크"}</strong>
          </div>
        </div>
      )}
      <div className="preview-footer">
        <span className="preview-name" title={link}>
          {link}
        </span>
        {url && (
          <a className="preview-open" href={url.href} target="_blank" rel="noopener noreferrer">
            새 창에서 열기
          </a>
        )}
      </div>
    </>
  );
}

function PreviewBody({ submission }: { submission: MySubmission }) {
  // 파일이 있으면 파일을, 없으면 링크를 보여줌 (둘 다면 아래에 링크도 한 줄)
  if (submission.fileName) {
    return (
      <>
        <FilePreview name={submission.fileName} fileUrl={submission.fileUrl} />
        {submission.link && safeUrl(submission.link) && (
          <a className="preview-extra-link" href={safeUrl(submission.link)!.href} target="_blank" rel="noopener noreferrer">
            함께 낸 링크: {submission.link}
          </a>
        )}
      </>
    );
  }
  if (submission.link) return <LinkPreview link={submission.link} />;
  return <p className="preview-message">제출한 내용이 비어 있어요</p>;
}

function SubmissionPreview({ assessmentId }: { assessmentId: number }) {
  const { data, error, reload } = useApi(async () => (await getMySubmission(assessmentId)).data, [assessmentId]);

  return (
    <div className="submission-preview">
      {data ? (
        <PreviewBody submission={data} />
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
