// catch로 넘어온 에러에서 화면에 보여줄 문구를 뽑아냄
export const getErrorMessage = (e: unknown, fallback: string) => {
  // fetch가 서버에 닿지 못하면 TypeError ("Failed to fetch")
  if (e instanceof TypeError) return "서버에 연결할 수 없습니다";
  // request()가 던진 서버 메시지
  if (e instanceof Error && e.message) return e.message;
  return fallback;
};
