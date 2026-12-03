import { getMySubmission, type MySubmission } from "../../api/room";
import { useApi } from "../../hooks/useApi";

/* =========================================================
   제출한 내용 미리보기 (제출하기 칸에서 입력칸 대신)
   내용을 띄우지 않고, 어떤 파일 / 사이트인지만 알 수 있게
   [색 아이콘] 종류(사진, PDF 문서, Google Drive, GitHub ...)
               파일 이름 / 링크 주소
               내려받기 / 열기
========================================================= */

type Kind = { label: string; tag: string; color: string };

// 파일 확장자 → 종류
const FILE_KINDS: [string[], string, string][] = [
  [["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "heic", "avif"], "사진", "#3E9B6B"],
  [["pdf"], "PDF 문서", "#D9534F"],
  [["hwp", "hwpx"], "한글 문서", "#2F7DD1"],
  [["doc", "docx"], "Word 문서", "#2B579A"],
  [["xls", "xlsx", "csv"], "Excel 표", "#217346"],
  [["ppt", "pptx"], "PowerPoint 발표", "#D24726"],
  [["mp4", "mov", "webm", "avi", "mkv"], "동영상", "#8E44AD"],
  [["mp3", "wav", "m4a"], "음성 파일", "#E67E22"],
  [["zip", "7z", "rar"], "압축 파일", "#8A8170"],
  [["txt", "md"], "텍스트", "#6F6A5E"],
];

const fileKind = (name: string): Kind => {
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  const found = FILE_KINDS.find(([exts]) => exts.includes(ext));
  return {
    label: found?.[1] ?? "파일",
    tag: (ext || "file").toUpperCase().slice(0, 4),
    color: found?.[2] ?? "#B3A991",
  };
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

// 링크 주소 → 사이트 종류
const linkKind = (url: URL | null): Kind => {
  const host = url?.hostname.replace(/^www\./, "") ?? "";
  const path = url?.pathname ?? "";

  if (host === "docs.google.com") {
    if (path.startsWith("/document")) return { label: "Google 문서", tag: "Docs", color: "#4285F4" };
    if (path.startsWith("/spreadsheets")) return { label: "Google 스프레드시트", tag: "Sheets", color: "#0F9D58" };
    if (path.startsWith("/presentation")) return { label: "Google 프레젠테이션", tag: "Slides", color: "#E8A600" };
    if (path.startsWith("/forms")) return { label: "Google 설문지", tag: "Forms", color: "#7248B9" };
  }
  if (host === "drive.google.com") return { label: "Google Drive", tag: "Drive", color: "#1FA463" };
  if (host === "github.com") return { label: "GitHub", tag: "Git", color: "#24292F" };
  if (host.endsWith("notion.so") || host.endsWith("notion.site")) return { label: "Notion", tag: "N", color: "#37352F" };
  if (host.endsWith("youtube.com") || host === "youtu.be") return { label: "YouTube", tag: "▶", color: "#E52D27" };
  if (host.endsWith("figma.com")) return { label: "Figma", tag: "Figma", color: "#A259FF" };
  if (host.endsWith("canva.com")) return { label: "Canva", tag: "Canva", color: "#00A6B4" };
  return { label: host ? `웹 링크 · ${host}` : "링크", tag: "LINK", color: "#B3A991" };
};

function PreviewCard({ kind, name, action }: { kind: Kind; name: string; action?: { href: string; text: string; download?: string } }) {
  return (
    <div className="preview-card">
      <span className="preview-tile" style={{ backgroundColor: kind.color }} aria-hidden="true">
        {kind.tag}
      </span>
      <span className="preview-info">
        <span className="preview-kind">{kind.label}</span>
        <span className="preview-name" title={name}>
          {name}
        </span>
      </span>
      {action && (
        <a
          className="preview-open"
          href={action.href}
          {...(action.download !== undefined
            ? { download: action.download }
            : { target: "_blank", rel: "noopener noreferrer" })}
        >
          {action.text}
        </a>
      )}
    </div>
  );
}

function PreviewBody({ submission }: { submission: MySubmission }) {
  const { fileName, fileUrl, link } = submission;
  const url = link ? safeUrl(link) : null;

  if (!fileName && !link) return <p className="preview-message">제출한 내용이 비어 있어요</p>;

  return (
    <>
      {fileName && (
        <PreviewCard
          kind={fileKind(fileName)}
          name={fileName}
          action={fileUrl ? { href: fileUrl, text: "내려받기", download: fileName } : undefined}
        />
      )}
      {link && (
        <PreviewCard kind={linkKind(url)} name={link} action={url ? { href: url.href, text: "열기" } : undefined} />
      )}
    </>
  );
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
