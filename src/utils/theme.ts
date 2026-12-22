/* =========================================================
   다크모드 켜고 끄기
   - <html data-theme="dark">이면 styles/dark.generated.css + dark.css가 적용됨
   - 고른 모드는 이 브라우저에 저장해서 다음에 들어와도 그대로
========================================================= */

export type Theme = "light" | "dark";

const KEY = "sugo-theme";

export const getTheme = (): Theme => (localStorage.getItem(KEY) === "dark" ? "dark" : "light");

export const applyTheme = (theme: Theme) => {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
};

export const setTheme = (theme: Theme) => {
  localStorage.setItem(KEY, theme);
  applyTheme(theme);
};
