import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";
import Markdown, { type MarkdownProps } from "./Markdown";

/* =========================================================
   수학 공식까지 보여주는 마크다운 (AI 답변, 공식이 들어 있는 수행평가 내용)
   - $x^2$ : 글 안의 공식,  $$ ... $$ : 한 줄 전체 공식
   - AI가 \( ... \), \[ ... \]로 쓰는 경우도 있어서 $ 모양으로 바꿔서 보여줌 (코드 안은 그대로)
   - 잘못된 공식은 화면이 깨지지 않고 원래 글자 그대로 빨갛게 보임 (rehype-katex 기본 동작)
   - KaTeX가 커서 LazyMarkdown이 math를 켰을 때만 이 파일을 받아옴
========================================================= */

const convert = (text: string) =>
  text
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, body: string) => `\n$$\n${body.trim()}\n$$\n`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, body: string) => `$${body.trim()}$`);

// 코드 블록(``` / ~~~, 안 닫혔으면 글 끝까지)과 `인라인 코드`
// split에 괄호로 넣어서, 나눈 조각 중 홀수 번째가 코드가 됨
const CODE = /(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]+`)/;

// 코드 안의 \( \[ (정규식, LaTeX 예시 등)는 그대로 두고 나머지만 $ 모양으로 바꿈
const toDollarMath = (text: string) =>
  text
    .split(CODE)
    .map((part, i) => (i % 2 === 1 ? part : convert(part)))
    .join("");

function MathMarkdown({ children, ...rest }: MarkdownProps) {
  return (
    <Markdown {...rest} extraRemarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
      {toDollarMath(children)}
    </Markdown>
  );
}

export default MathMarkdown;
