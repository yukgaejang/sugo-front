import { useEffect, useRef, useState } from "react";

// 팝업 공통 동작
// - ESC 키로 닫기 (canClose가 false면 막음. 예: 제출 중)
// - 팝업이 열려 있는 동안 뒤 페이지 스크롤 막기
// - 닫히면 팝업을 연 버튼으로 포커스 돌려주기 (키보드 사용자가 위치를 잃지 않게)
export function useModal(onClose: () => void, canClose = true) {
  // 팝업을 연 버튼 - 팝업 안 autoFocus가 포커스를 옮기기 전(첫 렌더)에 기억해 둠
  const [opener] = useState(() => document.activeElement);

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

      // 닫힌 뒤 포커스가 사라졌을 때만(body) 돌려줌
      // - 연 버튼이 없어졌으면(예: 삭제된 항목) 그대로 둠
      // - 개발 모드(StrictMode)의 가짜 닫힘 / 다시 열림에서는 포커스가 팝업 안에 남아 있어서 건드리지 않음
      setTimeout(() => {
        if (opener instanceof HTMLElement && opener.isConnected && document.activeElement === document.body) {
          opener.focus();
        }
      });
    };
  }, [opener]);

  // 바깥(어두운 배경) 클릭으로 닫기
  const handleOverlayClick = () => {
    if (canCloseRef.current) closeRef.current();
  };

  return { handleOverlayClick };
}
