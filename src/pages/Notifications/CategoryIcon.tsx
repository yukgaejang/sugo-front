import type { ReactNode } from "react";
import type { Category } from "./notificationView";

/* =========================
   종류별 아이콘 (선 아이콘, 색은 currentColor)
========================= */

const svg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const CategoryIcon = ({ category }: { category: Category }) => {
  switch (category) {
    case "마감":
      return svg(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>);
    case "수정":
      return svg(<><path d="M4.5 19.5l1-4L16 5a2.1 2.1 0 0 1 3 3L8.5 18.5z" /><path d="M14 7l3 3" /></>);
    case "질문":
    case "Q&A 답변":
      return svg(<path d="M5 18.5l1.2-3.6A7.5 7.5 0 1 1 9 18.1z" />);
    case "새 수행평가":
      return svg(<><path d="M14 3.5H7a1.5 1.5 0 0 0-1.5 1.5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z" /><path d="M14 3.5V8h4.5M12 11v6M9 14h6" /></>);
    case "공지":
      return svg(<><path d="M4 10v4h3l5 4V6L7 10z" /><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10" /></>);
    case "제출":
      return svg(<><path d="M12 15V4.5M8 8.5l4-4 4 4" /><path d="M5 14.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-4.5" /></>);
    case "점수":
      return svg(<path d="M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 9.7l5.4-.8z" />);
    case "기각":
      return svg(<><path d="M9 14L4.5 9.5 9 5" /><path d="M4.5 9.5H15a4.5 4.5 0 0 1 0 9h-3" /></>);
    case "참여":
      return svg(<><circle cx="10" cy="8.5" r="3.5" /><path d="M3.5 19.5a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" /></>);
  }
};

export default CategoryIcon;
