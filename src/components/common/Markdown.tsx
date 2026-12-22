import type { Ref } from "react";
import ReactMarkdown, { type Components, type Options } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import "./markdown.css";

/* =========================================================
   마크다운 글 보여주기 (수행평가 내용 등)
   - remark-gfm: 표, 체크박스(- [ ]), 취소선(~~), 주소 자동 링크
   - remark-breaks: 엔터 한 번도 줄바꿈으로 (예전에 그냥 글로 쓴 내용도 줄이 그대로 보이게)
   - remarkNoSetext: 글 바로 아래 "-----" / "=====" 줄이 위 글 덩어리 전체를 제목으로 바꾸는 규칙을 끔
     (발표 순서처럼 여러 줄 아래에 구분선을 그으면 그 위가 통째로 커졌음 → "---"는 구분선, "==="는 그냥 글자)
   - remark-gfm 각주([^1])도 됨 → "각주" / "본문으로"로 한국어 표시
   - HTML 태그: 안전한 것만 허용 (rehype-raw로 읽고 rehype-sanitize로 거름)
     <u>밑줄</u>, <mark>형광펜</mark>, <sub>/<sup> 아래·위 첨자, <kbd>키</kbd>, <details><summary>접기</summary>...</details>
     script / style / onclick / iframe 같은 건 지워지고, javascript: 같은 위험한 링크도 막음
   - rehype-highlight: ```js 처럼 언어를 적은 코드 블록은 색칠 (언어가 없으면 그냥 회색 칸)
   - 수학 공식($x^2$)은 글에 $가 있을 때 LazyMarkdown이 MathMarkdown으로 바꿔서 보여줌
========================================================= */

// 마크다운의 "밑줄 제목"(Setext heading) 끄기 - 제목은 # 으로만
function remarkNoSetext(this: { data: () => object }) {
  const data = this.data() as { micromarkExtensions?: unknown[] };
  (data.micromarkExtensions ??= []).push({ disable: { null: ["setextUnderline"] } });
}

// 허용할 HTML (GitHub 기본 목록 + 밑줄 / 형광펜 / 키 / 접기)
const schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "u", "mark", "kbd", "ins", "details", "summary"],
  attributes: {
    ...defaultSchema.attributes,
    details: ["open"],
  },
};

// 각주 제목 / 돌아가기 링크를 한국어로
const remarkRehypeOptions: Options["remarkRehypeOptions"] = {
  footnoteLabel: "각주",
  footnoteBackLabel: "본문으로 돌아가기",
};

// 링크는 새 탭에서 열기
// - 같은 글 안으로 가는 링크(#..., 각주 등)는 같은 탭에서, id / aria-label 같은 나머지 속성도 그대로
// - rehype-sanitize가 글 안의 id에 "user-content-"를 붙이므로(페이지의 다른 id와 안 겹치게)
//   #으로 시작하는 링크에도 같은 접두사를 붙여서 맞춤 (GitHub와 같은 방식)
//   예: 각주 링크 #user-content-fn-1 → 실제 id user-content-user-content-fn-1
const components: Components = {
  a: ({ node, href, children, ...rest }) => {
    void node;
    if (href?.startsWith("#")) {
      return (
        <a {...rest} href={`#user-content-${href.slice(1)}`}>
          {children}
        </a>
      );
    }
    return (
      <a {...rest} href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  },
};

export type MarkdownProps = {
  children: string;
  className?: string;
  ref?: Ref<HTMLDivElement>; // 바깥에서 높이를 재야 할 때 (학생 방 "더보기")
  math?: boolean; // 수학 공식($...$)도 보여줄지 - 안 주면 글에 $ / \( 가 있을 때 자동으로 켬 (LazyMarkdown)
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
        remarkRehypeOptions={remarkRehypeOptions}
        // 순서: HTML 읽기 → 위험한 것 거르기 → (공식) → 코드 색칠
        // (공식 / 색칠은 거른 뒤에 만든 것이라 지워지지 않음)
        rehypePlugins={[
          rehypeRaw,
          [rehypeSanitize, schema],
          ...(rehypePlugins ?? []),
          [rehypeHighlight, { detect: false, plainText: ["math", "txt", "text"] }],
        ]}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

export default Markdown;
