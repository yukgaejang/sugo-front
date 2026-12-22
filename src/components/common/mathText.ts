/* =========================================================
   글에서 수학 공식($...$)을 찾고, 공식이 아닌 $(금액)는 글자로 남기기
   - LazyMarkdown: 공식이 있는 글인지 (있으면 KaTeX가 든 MathMarkdown을 받아옴)
   - MathMarkdown: 보여주기 전에 \( \[ 를 $ 모양으로, 금액 $는 \$ 로
   (KaTeX 없이 가벼운 파일이라 LazyMarkdown에서 바로 불러도 됨)
========================================================= */

// 코드 블록(``` / ~~~, 안 닫혔으면 글 끝까지)과 `인라인 코드` - 이 안은 건드리지 않음
// split에 괄호로 넣어서, 나눈 조각 중 홀수 번째가 코드가 됨
const CODE = /(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]+`)/;

const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c);
const isDigit = (c: string | undefined) => c !== undefined && /[0-9]/.test(c);

// AI가 \( ... \), \[ ... \]로 쓰는 공식을 $ 모양으로
const toDollar = (text: string) =>
  text
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, body: string) => `\n$$\n${body.trim()}\n$$\n`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, body: string) => `$${body.trim()}$`);

// 한 줄 공식 $...$ 로 볼지 (Pandoc과 같은 규칙)
// - 여는 $ 바로 뒤가 공백이 아니고, 닫는 $ 바로 앞이 공백이 아니고, 닫는 $ 바로 뒤가 숫자가 아님
// → "입장료는 $5이고 간식은 $10입니다" 는 공식이 아님 (닫는 $ 뒤가 숫자)
// 공식이 아닌 $는 \$ 로 바꿔서 글자 그대로 보이게 함
const escapeMoney = (text: string): { text: string; found: boolean } => {
  let out = "";
  let found = false;
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === "\\" && i + 1 < text.length) {
      out += c + text[i + 1]; // 이미 \$ 처럼 쓴 건 그대로
      i += 2;
      continue;
    }
    if (c !== "$") {
      out += c;
      i += 1;
      continue;
    }
    // $$ ... $$ (블록 공식)
    if (text[i + 1] === "$") {
      const end = text.indexOf("$$", i + 2);
      if (end !== -1) {
        out += text.slice(i, end + 2);
        found = true;
        i = end + 2;
        continue;
      }
      out += "\\$\\$";
      i += 2;
      continue;
    }
    // $ ... $ (같은 줄 안에서 짝 찾기)
    const lineEnd = text.indexOf("\n", i);
    const close = text.slice(i + 1, lineEnd === -1 ? undefined : lineEnd).indexOf("$");
    const j = close === -1 ? -1 : i + 1 + close;
    if (j > i + 1 && !isSpace(text[i + 1]) && !isSpace(text[j - 1]) && !isDigit(text[j + 1])) {
      out += text.slice(i, j + 1);
      found = true;
      i = j + 1;
      continue;
    }
    out += "\\$";
    i += 1;
  }
  return { text: out, found };
};

// 코드 밖에서만 바꾸고, 공식이 하나라도 있는지 같이 알려 줌
export const prepareMath = (text: string): { text: string; hasMath: boolean } => {
  let hasMath = false;
  const parts = text.split(CODE).map((part, i) => {
    if (i % 2 === 1) return part;
    const r = escapeMoney(toDollar(part));
    if (r.found) hasMath = true;
    return r.text;
  });
  return { text: parts.join(""), hasMath };
};
