import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Pretendard 글꼴 (npm 패키지로 직접 포함, 화면에 쓰인 글자 범위만 내려받는 dynamic subset)
import 'pretendard/dist/web/static/pretendard-dynamic-subset.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
