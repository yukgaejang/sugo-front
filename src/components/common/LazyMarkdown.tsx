import { lazy, Suspense } from "react";
import type { MarkdownProps } from "./Markdown";

/* =========================================================
   마크다운을 필요할 때만 불러오기
   - react-markdown + remark 플러그인이 커서(gzip 약 50KB) 첫 화면(로그인 / 메인) 파일에서 뺌
   - 학생 방 / 수행평가 등록 화면에서 처음 쓸 때 따로 받아옴
   - 받아오는 동안은 같은 칸에 글을 그대로(줄바꿈 유지) 보여줌
========================================================= */

const Markdown = lazy(() => import("./Markdown"));

function LazyMarkdown(props: MarkdownProps) {
  const { children, className = "", ref } = props;

  return (
    <Suspense
      fallback={
        <div ref={ref} className={`markdown ${className}`.trim()} style={{ whiteSpace: "pre-line" }}>
          {children}
        </div>
      }
    >
      <Markdown {...props} />
    </Suspense>
  );
}

export default LazyMarkdown;
