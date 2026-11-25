import type { Ref } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import "./markdown.css";

/* =========================================================
   마크다운 글 보여주기 (수행평가 내용 등)
   - remark-gfm: 표, 체크박스(- [ ]), 취소선(~~), 주소 자동 링크
   - remark-breaks: 엔터 한 번도 줄바꿈으로 (예전에 그냥 글로 쓴 내용도 줄이 그대로 보이게)
   - 글 안의 HTML 태그는 실행하지 않고, javascript: 같은 위험한 링크도 막음 (react-markdown 기본 동작)
========================================================= */

// 링크는 새 탭에서 열기
const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
};

export type MarkdownProps = {
  children: string;
  className?: string;
  ref?: Ref<HTMLDivElement>; // 바깥에서 높이를 재야 할 때 (학생 방 "더보기")
};

function Markdown({ children, className = "", ref }: MarkdownProps) {
  return (
    <div ref={ref} className={`markdown ${className}`.trim()}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}

export default Markdown;
