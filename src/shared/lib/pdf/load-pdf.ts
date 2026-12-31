import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

import type { PdfRect, PositionedPiece } from './text-rects'

/** 쪽의 글자 조각 (pdf.js text item 중 우리가 쓰는 것) */
export type PdfTextItem = PositionedPiece

/** 화면 좌표(CSS px, 쪽 왼쪽 위 기준)의 사각형 */
export type ViewRect = { left: number; top: number; width: number; height: number }

/** 쪽 그리기 작업. 끝나면 `done`이 풀리고, 취소로 끝나면 오류 없이 풀린다 */
export type RenderTask = { done: Promise<void>; cancel: () => void }

export type PdfPage = {
  /** 배율 1의 쪽 크기(PDF 단위, 1/72인치) */
  width: number
  height: number
  textItems: () => Promise<PdfTextItem[]>
  /** canvas에 `scale`(화면 배율) × `pixelRatio`로 그리고, canvas의 CSS 크기는 화면 배율로 둔다 */
  render: (canvas: HTMLCanvasElement, scale: number, pixelRatio: number) => RenderTask
  /** PDF 사각형을 화면 배율의 좌표로 바꾼다 */
  toView: (rect: PdfRect, scale: number) => ViewRect
}

export type PdfDocument = {
  pageCount: number
  page: (pageNumber: number) => Promise<PdfPage>
  /** pdf.js 문서와 작업자 자원을 정리한다 */
  destroy: () => void
}

/**
 * pdf.js가 필요할 때 받는 파일의 폴더. pdf.js 6은 폴더 주소만 받고 파일 이름을 스스로 붙인다.
 * `vite.config.ts`의 `pdfjsAssets` 플러그인이 `pdfjs-dist`의 같은 이름 폴더를 개발 서버에서 내주고 빌드에 복사한다.
 */
const ASSET_BASE = `${import.meta.env.BASE_URL}pdfjs/`

const isCancelled = (error: unknown) =>
  error instanceof Error && error.name === 'RenderingCancelledException'

/**
 * PDF 바이트를 pdf.js로 연다 (phase 26). pdf.js(1MB 남짓)는 처음 부를 때 받는다.
 * 한글 글꼴을 넣지 않은 PDF를 위해 CMap, 표준 글꼴, 이미지 해독용 wasm, CMYK 색 변환용 ICC 폴더를 넘긴다.
 */
export async function loadPdf(data: Uint8Array): Promise<PdfDocument> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const task = pdfjs.getDocument({
    data,
    cMapUrl: `${ASSET_BASE}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${ASSET_BASE}standard_fonts/`,
    wasmUrl: `${ASSET_BASE}wasm/`,
    iccUrl: `${ASSET_BASE}iccs/`,
  })
  // 열지 못해도 작업자는 떠 있다. 정리하지 않으면 패널을 닫아도 남는다 (리뷰 26 발견 2)
  const doc = await task.promise.catch((error: unknown) => {
    void task.destroy()
    throw error
  })

  return {
    pageCount: doc.numPages,
    destroy: () => void task.destroy(),
    page: async (pageNumber) => {
      const page = await doc.getPage(pageNumber)
      const base = page.getViewport({ scale: 1 })
      return {
        width: base.width,
        height: base.height,
        textItems: async () => {
          const content = await page.getTextContent()
          return content.items.flatMap((item) =>
            'str' in item
              ? [
                  {
                    str: item.str,
                    transform: item.transform,
                    width: item.width,
                    height: item.height,
                  },
                ]
              : [],
          )
        },
        render: (canvas, scale, pixelRatio) => {
          const viewport = page.getViewport({ scale: scale * pixelRatio })
          canvas.width = Math.floor(viewport.width)
          canvas.height = Math.floor(viewport.height)
          canvas.style.width = `${base.width * scale}px`
          canvas.style.height = `${base.height * scale}px`
          const render = page.render({ canvas, viewport })
          return {
            done: render.promise.catch((error: unknown) => {
              if (!isCancelled(error)) throw error
            }),
            cancel: () => render.cancel(),
          }
        },
        toView: (rect, scale) => {
          // pdf.js 6에는 사각형 변환이 없어서 맞모서리 두 점을 바꾼다 (y가 뒤집힌다)
          const viewport = page.getViewport({ scale })
          const [x1, y1] = viewport.convertToViewportPoint(rect.x, rect.y) as [number, number]
          const [x2, y2] = viewport.convertToViewportPoint(
            rect.x + rect.width,
            rect.y + rect.height,
          ) as [number, number]
          return {
            left: Math.min(x1, x2),
            top: Math.min(y1, y2),
            width: Math.abs(x2 - x1),
            height: Math.abs(y2 - y1),
          }
        },
      }
    },
  }
}
