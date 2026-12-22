import type { Kind } from "./fileKinds";

type Props = {
  kind: Kind;
  name: string; // 파일 이름 / 링크 주소
  meta: string; // 아래 작은 줄 (예: "PDF 문서 · 1.2MB")
  // 오른쪽 "다운로드" / "열기": href(주소가 있을 때) 또는 onClick(실제 서버 파일 - 누를 때 주소를 받음)
  action?: { text: string; href?: string; download?: string; onClick?: () => void };
  onRemove?: () => void; // 오른쪽 ✕ (제출 전 고른 파일 빼기)
};

// 파일 / 링크 한 줄: [PDF] 보고서.pdf
//                         PDF 문서 · 1.2MB          다운로드
function FileRow({ kind, name, meta, action, onRemove }: Props) {
  return (
    <div className="file-row">
      <span className="file-tile" style={{ color: kind.color }} aria-hidden="true">
        {kind.tag}
      </span>

      <span className="file-info">
        <span className="file-row-name" title={name}>
          {name}
        </span>
        <span className="file-meta">{meta}</span>
      </span>

      {action?.onClick && (
        <button type="button" className="file-action" onClick={action.onClick}>
          {action.text}
        </button>
      )}
      {action?.href && (
        <a
          className="file-action"
          href={action.href}
          {...(action.download !== undefined
            ? { download: action.download }
            : { target: "_blank", rel: "noopener noreferrer" })}
        >
          {action.text}
        </a>
      )}
      {onRemove && (
        <button type="button" className="file-row-remove" onClick={onRemove} aria-label={`${name} 빼기`}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  );
}

export default FileRow;
