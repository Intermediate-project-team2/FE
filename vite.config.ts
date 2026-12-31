import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** pdf.js가 필요할 때 받는 파일의 폴더 (phase 26). `shared/lib/pdf/load-pdf.ts`가 `{base}pdfjs/{폴더}/`로 넘긴다 */
const PDFJS_ASSET_DIRS = ['cmaps', 'standard_fonts', 'wasm', 'iccs'] as const
const PDFJS_CONTENT_TYPES: Record<string, string> = {
  '.wasm': 'application/wasm',
  '.js': 'text/javascript',
}

/**
 * pdf.js 6은 CMap·표준 글꼴·wasm·ICC를 폴더 주소로만 받고 파일 이름을 스스로 붙인다. 그래서 해시가 붙는 자산으로는 넣지 못한다.
 * 설치한 `pdfjs-dist`의 그 폴더들을 개발 서버에서는 `/pdfjs/…`로 내주고, 빌드 때는 `dist/pdfjs/…`로 복사한다.
 * 내주는 파일은 시작할 때 읽은 목록에 있는 것만이다 (다른 경로로 새지 않는다).
 */
function pdfjsAssets(): Plugin {
  const root = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
  const files = new Map<string, string>(
    PDFJS_ASSET_DIRS.flatMap((dir) =>
      readdirSync(join(root, dir), { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => [`pdfjs/${dir}/${entry.name}`, join(root, dir, entry.name)] as const),
    ),
  )

  return {
    name: 'pdfjs-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const { base } = server.config
        const path = req.url?.split('?')[0] ?? ''
        const file = path.startsWith(base) ? files.get(path.slice(base.length)) : undefined
        if (file === undefined) return next()
        res.setHeader(
          'Content-Type',
          PDFJS_CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
        )
        res.end(readFileSync(file))
      })
    },
    generateBundle() {
      for (const [fileName, file] of files) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(file) })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 접두사 없는 변수까지 읽되, 이 값은 vite.config 안에서만 쓰고 클라이언트 번들에는 들어가지 않는다.
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss(), pdfjsAssets()],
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
