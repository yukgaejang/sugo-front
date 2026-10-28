import { useEffect, useRef } from "react";

// 팝업 공통 동작
// - ESC 키로 닫기 (canClose가 false면 막음. 예: 제출 중)
// - 팝업이 열려 있는 동안 뒤 페이지 스크롤 막기
export function useModal(onClose: () => void, canClose = true) {
  // 부모가 매번 새 함수를 넘겨도 이벤트를 다시 걸지 않도록 ref에 보관
  const closeRef = useRef(onClose);
  const canCloseRef = useRef(canClose);

  useEffect(() => {
    closeRef.current = onClose;
    canCloseRef.current = canClose;
  });

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && canCloseRef.current) closeRef.current();
    };
    window.addEventListener("keydown", handleKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // 바깥(어두운 배경) 클릭으로 닫기
  const handleOverlayClick = () => {
    if (canCloseRef.current) closeRef.current();
  };

  return { handleOverlayClick };
}
