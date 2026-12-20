import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 접두사 없는 변수까지 읽되, 이 값은 vite.config 안에서만 쓰고 클라이언트 번들에는 들어가지 않는다.
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              // 모든 화면이 쓰고 우리 코드보다 드물게 바뀐다. 따로 두면 다시 배포해도 캐시를 쓰고,
              // 첫 덩어리가 500 kB 경고선 아래로 내려간다 (phase 16).
              {
                name: 'vendor-react',
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
              },
            ],
          },
        },
      },
    },
    server: {
      proxy: {
        // 개발 중 /api 요청을 BE 로컬 서버로 넘겨 CORS 설정 없이 붙을 수 있게 한다.
        '/api': {
          target: env.API_PROXY_TARGET || 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  }
})
