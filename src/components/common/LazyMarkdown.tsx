import { lazy, Suspense } from "react";
import type { MarkdownProps } from "./Markdown";

/* =========================================================
   마크다운을 필요할 때만 불러오기
   - react-markdown + remark 플러그인이 커서(gzip 약 50KB) 첫 화면(로그인 / 메인) 파일에서 뺌
   - 학생 방 / 수행평가 등록 화면에서 처음 쓸 때 따로 받아옴
   - 받아오는 동안은 같은 칸에 글을 그대로(줄바꿈 유지) 보여줌
========================================================= */

const Markdown = lazy(() => import("./Markdown"));
// 수학 공식까지 보여주는 버전 (KaTeX가 커서 공식이 있는 글을 처음 볼 때만 따로 받아옴)
const MathMarkdown = lazy(() => import("./MathMarkdown"));

// 공식이 들어 있을 것 같은 글: $$ / $x$ / \( \[ (돈 "$5" 하나만 있는 글은 아님)
const MATH_HINT = /\$\$|\$[^\s$][^$\n]*\$|\\\(|\\\[/;

function LazyMarkdown(props: MarkdownProps) {
  const { children, className = "", ref } = props;
  // math를 안 주면 글을 보고 정함 (수행평가 내용에 공식을 써도 보이게)
  const math = props.math ?? MATH_HINT.test(children);
  const Body = math ? MathMarkdown : Markdown;

  return (
    <Suspense
      fallback={
        <div ref={ref} className={`markdown ${className}`.trim()} style={{ whiteSpace: "pre-line" }}>
          {children}
        </div>
      }
    >
      <Body {...props} />
    </Suspense>
  );
}

export default LazyMarkdown;
