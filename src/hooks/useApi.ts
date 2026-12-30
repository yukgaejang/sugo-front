import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "../utils/error";

type Result<T> = { key: string; depsKey: string; data: T | null; error: string };

// 페이지에서 처음 데이터를 불러올 때 쓰는 공통 훅
//
//   const { data, loading, error, reload, setData } = useApi(
//     async () => (await getRoom(roomId)).data,
//     [roomId]
//   );
//
// - deps가 바뀌면 다시 불러오고, 늦게 도착한 이전 응답은 무시함
// - reload() : 다시 불러오기 (에러 화면의 "다시 시도", 제출 후 새로고침 등)
// - setData(prev => next) : 추가 / 수정 / 삭제 후 다시 요청하지 않고 화면만 바꿀 때
// - reload() 중에는 이전 data를 그대로 보여줌 (화면 깜빡임 방지)
//   deps가 바뀐 경우(다른 방으로 이동 등)에는 이전 data를 보여주지 않음
export function useApi<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  // 요청 하나를 구분하는 값 (deps나 reload 횟수가 바뀌면 새 요청)
  const depsKey = JSON.stringify(deps);
  const key = `${depsKey}#${reloadCount}`;

  // 매 렌더마다 최신 loader를 쓰도록 ref에 보관 (useEffect 의존성에 넣지 않기 위해)
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  });

  useEffect(() => {
    let ignore = false;

    loaderRef.current().then(
      (data) => {
        if (!ignore) setResult({ key, depsKey, data, error: "" });
      },
      (e: unknown) => {
        if (!ignore) setResult({ key, depsKey, data: null, error: getErrorMessage(e, "정보를 불러오지 못했습니다") });
      }
    );

    return () => {
      ignore = true;
    };
    // key 안에 depsKey가 들어 있어서 key만 보면 됨
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const reload = useCallback(() => setReloadCount((c) => c + 1), []);

  const setData = useCallback((update: (prev: T) => T) => {
    setResult((prev) => (prev && prev.data !== null ? { ...prev, data: update(prev.data) } : prev));
  }, []);

  const loading = result?.key !== key;
  const sameDeps = result?.depsKey === depsKey;

  return {
    data: sameDeps ? (result?.data ?? null) : null,
    loading,
    error: loading ? "" : (result?.error ?? ""),
    reload,
    setData,
  };
}
