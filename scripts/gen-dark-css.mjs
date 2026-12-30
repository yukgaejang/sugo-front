// 다크모드 CSS 만들기: npm run dark:css
// - src 안의 CSS를 모두 읽어서, 색이 들어간 규칙마다 html[data-theme="dark"]용 규칙을 만들어
//   src/styles/dark.generated.css에 씀 (이 파일은 직접 고치지 않고, CSS를 바꾼 뒤 이 명령을 다시 실행)
// - 배경은 어둡게, 테두리는 연한 회색, 글씨는 밝게, 노랑 / 빨강 같은 포인트 색은 채도만 낮춤
// - 직접 맞추고 싶은 곳은 src/styles/dark.css에 따로 씀 (이 파일보다 뒤에 불러옴)
// - 색 변수(src/styles/colors.css의 --color-* / --bg-* / --border-* / --text-*)는 다크 값을 여기서 같이 만듦
//   (변수 이름 앞부분으로 글씨 / 테두리 / 배경을 정함 → 같은 색이라도 쓰임에 따라 다크 색이 다름)
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath: 경로에 공백 / 한글이 있어도 %20 등으로 바뀌지 않게
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "src");
const OUT = join(SRC, "styles", "dark.generated.css");
const SKIP = new Set([OUT, join(SRC, "styles", "dark.css")]);
const DARK = 'html[data-theme="dark"]';

// 색이 들어갈 수 있는 속성 (그림자는 어두운 화면에서도 그대로 둠)
const COLOR_PROPS = /^(color|background(-color)?|border(-(top|right|bottom|left))?(-color)?|outline(-color)?|fill|stroke|caret-color|text-decoration(-color)?|accent-color)$/;
// 색 변수(var(--text-main) 등)도 색으로 봄: 다크 규칙을 원래처럼 만들어서 :hover 등의 우선순위가 그대로 유지되게
// (변수 값은 colors.css의 다크 값으로 바뀌므로 그대로 둠)
const COLOR_TOKEN = /var\(--(?:color|bg|border|text)-[\w-]+\)|#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(white|black)\b/g;
const isColorVar = (token) => token.startsWith("var(");

// ---------- 색 계산 ----------

const parse = (token) => {
  const t = token.toLowerCase();
  if (t === "white") return [255, 255, 255, 1];
  if (t === "black") return [0, 0, 0, 1];
  if (t.startsWith("#")) {
    let h = t.slice(1);
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  const [r, g, b, a = 1] = t.replace(/rgba?\(|\)/g, "").split(/[\s,/]+/).filter(Boolean).map(Number);
  return [r, g, b, a];
};

const toHsl = ([r, g, b]) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};

const toRgb = ([h, s, l]) => {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return [f(0), f(8), f(4)];
};

const hex = ([r, g, b], a) => {
  const c = "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
  return a < 1 ? `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})` : c;
};

// 글씨(color)인지, 배경 / 테두리인지에 따라 밝기를 다르게 뒤집음
// kind: "text"(글씨) / "border"(테두리) / "bg"(배경 등)
const mapColor = (token, kind, disabled) => {
  const isText = kind === "text";
  const [r, g, b, a] = parse(token);
  const [h, s, l] = toHsl([r, g, b]);
  // 포인트 색 (노랑 버튼, 빨간 경고 등): 어두운 화면에서 너무 쨍하지 않게 채도만 낮춤 (#FFCE01 → #D8B523 정도, 노란색은 보이되 쨍하지 않게)
  if (s >= 0.45 && l >= 0.35 && l <= 0.75) return hex(toRgb([h, s * 0.72, l * 0.98]), a);
  // 흰 글씨 (노란 버튼 위 등): 그대로 (비활성 버튼은 흐리게 보여야 해서 바꿈)
  if (isText && l >= 0.97 && !disabled) return token;
  // 반투명 검정 (흐린 막, 그림자): 그대로
  if (l <= 0.05 && a < 1) return token;
  // 나머지는 누런 기운 없는 중립 회색 (아주 살짝 푸른 기운, 참고 화면 #111113 느낌)
  // 아주 밝거나 어두운 색은 HSL 채도가 과장돼서(#FFFEF9도 채도 100%), 실제 색 기운(최대 - 최소)으로 판단
  const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
  const NEUTRAL = [240, 0.04];
  // 테두리: 은은한 회색 (원래 진한 테두리일수록 조금 더 밝게)
  if (kind === "border") return hex(toRgb([...NEUTRAL, 0.18 + (1 - l) * 0.4]), a);
  // 글씨: 진한 글씨 → 흰색에 가깝게, 연한 회색 글씨 → 중간 회색
  if (isText) return hex(toRgb([...NEUTRAL, 0.96 - l * 0.62]), a);
  // 배경: 페이지(#FFFEF9 등) → 거의 검정, 흰 카드 → 그보다 조금 밝은 회색
  // 연노랑 칩(방 참여 등)처럼 색 기운이 뚜렷한 배경만 노란 기운을 조금 남김
  const nl = l >= 0.995 ? 0.115 : 0.95 - l * 0.89;
  return chroma >= 0.08 ? hex(toRgb([h, Math.min(0.3, chroma * 2.5), nl]), a) : hex(toRgb([...NEUTRAL, nl]), a);
};

// 노란 배경(노란 버튼, 고른 날짜 등) 위 글씨: 어두운 화면에서는 흰 / 밝은 글씨 대신 검정 (노랑 + 흰 글씨는 눈이 아픔)
// ※ 노란 배경과 글씨 색(color)이 "같은 규칙"에 있어야 바뀜
//   (.chip.active { background: 노랑 }처럼 배경만 따로 쓰고 글씨는 다른 규칙에 두면 걸리지 않음 → 같은 규칙에 color도 같이 쓸 것)
const ON_YELLOW = "#111113";
// colors.css의 변수 값 (var(--color-primary)가 노란색인지 알려고)
const TOKENS = Object.fromEntries(
  [...readFileSync(join(SRC, "styles", "colors.css"), "utf8").matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})/g)].map((m) => [m[1], m[2]]),
);
// 진한 노랑인지: 노랑 색상(38~58도) + 채도 높음 + 너무 밝거나 어둡지 않음 (연노랑 배경은 다크모드에서 어두워지니 빼고)
const isYellow = (token) => {
  const t = isColorVar(token) ? TOKENS[token.slice(4, -1)] : token;
  if (!t) return false;
  const [r, g, b, a] = parse(t);
  const [h, s, l] = toHsl([r, g, b]);
  return a === 1 && h >= 38 && h <= 58 && s >= 0.45 && l >= 0.35 && l <= 0.75;
};

// ---------- CSS 읽기 (중괄호만 따라가는 단순한 방식, @media 같은 감싸는 규칙은 그대로 유지) ----------

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith(".css") && !SKIP.has(p)) files.push(p);
  }
};
walk(SRC);
files.sort();

// 선택자를 쉼표로 나눔 (:is(.a, .b)처럼 괄호 안의 쉼표는 나누지 않음)
const splitSelectors = (sel) => {
  const parts = [];
  let depth = 0, cur = "";
  for (const c of sel) {
    if (c === "(") depth++;
    else if (c === ")") depth--;
    if (c === "," && depth === 0) { parts.push(cur); cur = ""; }
    else cur += c;
  }
  parts.push(cur);
  return parts;
};

const darkSelector = (sel) =>
  splitSelectors(sel)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (/^(:root|html)\b/.test(s) ? s.replace(/^(:root|html)/, DARK) : `${DARK} ${s}`))
    .join(",\n");

const convert = (css) => {
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let out = "", i = 0;
  const block = (indent) => {
    let text = "";
    while (i < css.length) {
      const open = css.indexOf("{", i), close = css.indexOf("}", i);
      if (close !== -1 && (open === -1 || close < open)) { i = close + 1; return text; }
      if (open === -1) { i = css.length; return text; }
      const head = css.slice(i, open).trim().replace(/\s+/g, " ");
      i = open + 1;
      if (head.startsWith("@media") || head.startsWith("@supports") || head.startsWith("@container")) {
        const inner = block(indent + "  ");
        if (inner) text += `${indent}${head} {\n${inner}${indent}}\n`;
        continue;
      }
      // @keyframes 등: 안쪽에 { } 가 또 있어서, 짝을 세서 블록 전체를 건너뜀
      // (첫 } 까지만 넘기면 남은 } 를 파일 끝으로 알고 그 아래 규칙을 다 놓쳤음)
      if (head.startsWith("@")) {
        let depth = 1;
        while (depth && i < css.length) {
          const c = css[i++];
          if (c === "{") depth++;
          else if (c === "}") depth--;
        }
        continue;
      }
      const end = css.indexOf("}", i), body = css.slice(i, end);
      i = end + 1;
      const decls = [];
      const bgMatch = body.match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/);
      const yellowBg = !!bgMatch && !/gradient|url\(/.test(bgMatch[1]) && (bgMatch[1].match(COLOR_TOKEN) || []).some(isYellow);
      for (const d of body.split(";")) {
        const m = d.match(/^\s*([\w-]+)\s*:\s*([\s\S]+?)\s*$/);
        if (!m) continue;
        const [, prop, value] = m;
        const isVar = /^--(color|bg|border|text)-/.test(prop); // colors.css의 색 변수 정의 (--scrollbar-thumb 같은 다른 변수는 그대로)
        if (!isVar && !COLOR_PROPS.test(prop)) continue;
        if (!value.match(COLOR_TOKEN)) continue;
        const kind = isVar
          ? (prop.startsWith("--text-") ? "text" : prop.startsWith("--border-") ? "border" : "bg")
          : prop === "color" || prop === "caret-color" ? "text" : /^(border|outline)/.test(prop) ? "border" : "bg";
        const mapped = (v) => v.replace(COLOR_TOKEN, (t) => (isColorVar(t) ? t : mapColor(t, kind, /disabled/.test(head))));
        const colors = value.match(COLOR_TOKEN);
        if (prop === "color" && yellowBg && !/disabled/.test(head)) {
          decls.push(`color: ${ON_YELLOW}`);
          continue;
        }
        // border / outline / text-decoration 줄임 속성은 색만 바꿈 (굵기 / 모양은 원래 규칙을 따르게)
        if (/^(border(-(top|right|bottom|left))?|outline|text-decoration)$/.test(prop) && colors.length === 1) {
          decls.push(`${prop}-color: ${mapped(colors[0])}`);
          continue;
        }
        // background에 색 하나만 있으면 background-color로 (그림 / 위치 등은 원래 규칙을 따르게)
        if (prop === "background" && colors.length === 1 && !/gradient|url\(/.test(value)) {
          decls.push(`background-color: ${mapped(colors[0])}`);
          continue;
        }
        // 다크 규칙이 원래 :hover 등을 덮지 않게, 바뀌지 않는 색도 같이 적음
        decls.push(`${prop}: ${mapped(value)}`);
      }
      if (decls.length) text += `${indent}${darkSelector(head).replace(/\n/g, "\n" + indent)} {\n${decls.map((d) => `${indent}  ${d};`).join("\n")}\n${indent}}\n`;
    }
    return text;
  };
  out = block("");
  return out;
};

let result = `/* 이 파일은 scripts/gen-dark-css.mjs가 만든 파일이에요. 직접 고치지 말고 CSS를 바꾼 뒤 npm run dark:css를 다시 실행하세요.
   직접 맞추고 싶은 곳은 src/styles/dark.css에 쓰세요. */\n\n${DARK} {\n  color-scheme: dark;\n}\n`;
for (const f of files) {
  const part = convert(readFileSync(f, "utf8"));
  if (part) result += `\n/* ${relative(SRC, f).replace(/\\/g, "/")} */\n${part}`;
}
writeFileSync(OUT, result);
console.log(`dark.generated.css: ${files.length}개 파일, ${result.split("\n").length}줄`);
