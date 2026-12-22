import type { Ref } from "react";
import ReactMarkdown, { type Components, type Options } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import "./markdown.css";

/* =========================================================
   마크다운 글 보여주기 (수행평가 내용 등)
   - remark-gfm: 표, 체크박스(- [ ]), 취소선(~~), 주소 자동 링크
   - remark-breaks: 엔터 한 번도 줄바꿈으로 (예전에 그냥 글로 쓴 내용도 줄이 그대로 보이게)
   - remarkNoSetext: 글 바로 아래 "-----" / "=====" 줄이 위 글 덩어리 전체를 제목으로 바꾸는 규칙을 끔
     (발표 순서처럼 여러 줄 아래에 구분선을 그으면 그 위가 통째로 커졌음 → "---"는 구분선, "==="는 그냥 글자)
   - 글 안의 HTML 태그는 실행하지 않고, javascript: 같은 위험한 링크도 막음 (react-markdown 기본 동작)
========================================================= */

// 마크다운의 "밑줄 제목"(Setext heading) 끄기 - 제목은 # 으로만
function remarkNoSetext(this: { data: () => object }) {
  const data = this.data() as { micromarkExtensions?: unknown[] };
  (data.micromarkExtensions ??= []).push({ disable: { null: ["setextUnderline"] } });
}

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
  math?: boolean; // 수학 공식($...$)도 보여줄지 - AI 답변에서만 켬 (LazyMarkdown이 MathMarkdown으로 바꿔 줌)
};

// MathMarkdown이 공식 플러그인을 끼워 넣을 때만 씀
type InnerProps = MarkdownProps & {
  extraRemarkPlugins?: Options["remarkPlugins"];
  rehypePlugins?: Options["rehypePlugins"];
};

function Markdown({ children, className = "", ref, extraRemarkPlugins = [], rehypePlugins = [] }: InnerProps) {
  return (
    <div ref={ref} className={`markdown ${className}`.trim()}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks, remarkNoSetext, ...(extraRemarkPlugins ?? [])]}
        rehypePlugins={rehypePlugins}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

export default Markdown;
