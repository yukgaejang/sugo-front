import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // /api 로 시작하는 요청을 백엔드 서버로 대신 전달 (개발할 때 CORS 우회)
      '/api': {
        target: 'https://port-0-sugo-back-mttuiuotecd2bf28.sel3.cloudtype.app',
        changeOrigin: true,
      },
    },
  },
})