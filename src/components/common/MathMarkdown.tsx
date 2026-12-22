import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";
import Markdown, { type MarkdownProps } from "./Markdown";
import { prepareMath } from "./mathText";

/* =========================================================
   수학 공식까지 보여주는 마크다운 (AI 답변, 공식이 들어 있는 수행평가 내용)
   - $x^2$ : 글 안의 공식,  $$ ... $$ : 한 줄 전체 공식
   - AI가 \( ... \), \[ ... \]로 쓰는 경우도 있어서 $ 모양으로 바꿔서 보여줌 (코드 안은 그대로)
   - "$5이고 $10" 같은 금액은 공식이 아니라 글자 그대로 (mathText.ts)
   - 잘못된 공식은 화면이 깨지지 않고 원래 글자 그대로 빨갛게 보임 (rehype-katex 기본 동작)
   - KaTeX가 커서 LazyMarkdown이 math를 켰을 때만 이 파일을 받아옴
========================================================= */

function MathMarkdown({ children, ...rest }: MarkdownProps) {
  return (
    <Markdown {...rest} extraRemarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
      {prepareMath(children).text}
    </Markdown>
  );
}

export default MathMarkdown;
