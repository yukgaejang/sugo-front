import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Pretendard 가변 글꼴 (npm 패키지로 직접 포함, 화면에 쓰인 글자 범위만 내려받는 dynamic subset)
// 굵기별 고정 글꼴 버전보다 CSS가 약 10분의 1 (글꼴 이름: "Pretendard Variable" → index.css의 --font-sans)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './styles/colors.css'
import './index.css'
// 선생님 / 학생 화면 공통 스타일 (페이지 틀, 카드, 팝업 등) - 각 페이지 CSS보다 먼저
import './styles/common.css'
import App from './App.tsx'
// 다크모드 (헤더의 "다크모드" 버튼으로 켜고 끔) - 자동으로 만든 색 + 직접 맞춘 색
import './styles/dark.generated.css'
import './styles/dark.css'
import { applyTheme, getTheme } from './utils/theme'

// 화면을 그리기 전에 저장된 모드를 먼저 적용 (밝은 화면이 잠깐 보였다 바뀌지 않게)
applyTheme(getTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
