import { beforeEach, describe, expect, it, vi } from 'vitest'

import { loadPdf } from './load-pdf'

// phase 26: pdf.js(pdfjs-dist)를 늦게 불러 PDF를 열고, 우리가 쓰는 것(쪽 수, 쪽 크기, 글자 조각, 그리기, 좌표 바꾸기)만 감싼다.
// pdf.js는 jsdom에서 돌지 않으므로 가짜로 바꿔 우리가 넘기는 값과 돌려받는 값만 본다.
const fake = vi.hoisted(() => {
  const viewport = (scale: number) => ({
    width: 600 * scale,
    height: 800 * scale,
    // 실제 pdf.js처럼 y를 뒤집는다: PDF의 아래쪽(y 작음)이 화면의 아래쪽(top 큼)
    // pdf.js 6에는 점 변환만 있다(convertToViewportRectangle 없음)
    convertToViewportPoint: (x: number, y: number) => [x * scale, (800 - y) * scale],
  })
  const renderTask = { promise: Promise.resolve(), cancel: vi.fn() }
  const page = {
    getViewport: vi.fn(({ scale }: { scale: number }) => viewport(scale)),
    getTextContent: vi.fn(async () => ({
      items: [
        { str: '사업예산', transform: [10, 0, 0, 10, 50, 700], width: 40, height: 10, dir: 'ltr' },
        { type: 'beginMarkedContent', id: 'm1' },
      ],
    })),
    render: vi.fn(() => renderTask),
    cleanup: vi.fn(),
  }
  const doc = { numPages: 40, getPage: vi.fn(async () => page) }
  const loadingTask = { promise: Promise.resolve(doc), destroy: vi.fn(async () => {}) }
  return {
    page,
    doc,
    renderTask,
    loadingTask,
    getDocument: vi.fn(() => loadingTask),
    GlobalWorkerOptions: { workerSrc: '' },
  }
})

vi.mock('pdfjs-dist', () => ({
  getDocument: fake.getDocument,
  GlobalWorkerOptions: fake.GlobalWorkerOptions,
}))

beforeEach(() => {
  fake.renderTask.promise = Promise.resolve()
})

describe('loadPdf', () => {
  it('바이트로 문서를 열고, CMap·표준 글꼴·wasm 폴더와 작업자 주소를 넘긴다', async () => {
    const bytes = new Uint8Array([37, 80, 68, 70])
    const doc = await loadPdf(bytes)

    expect(fake.getDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        data: bytes,
        cMapUrl: '/pdfjs/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/pdfjs/standard_fonts/',
        wasmUrl: '/pdfjs/wasm/',
      }),
    )
    expect(fake.GlobalWorkerOptions.workerSrc).toMatch(/pdf\.worker/)
    expect(doc.pageCount).toBe(40)
  })

  it('쪽: 배율 1의 크기와, 글자가 있는 조각만(표시용 조각 빼고)', async () => {
    const page = await (await loadPdf(new Uint8Array())).page(12)

    expect(fake.doc.getPage).toHaveBeenCalledWith(12)
    expect(page.width).toBe(600)
    expect(page.height).toBe(800)
    expect(await page.textItems()).toEqual([
      { str: '사업예산', transform: [10, 0, 0, 10, 50, 700], width: 40, height: 10 },
    ])
  })

  it('PDF 사각형을 화면 좌표(배율 적용, 왼쪽 위 기준)로 바꾼다', async () => {
    const page = await (await loadPdf(new Uint8Array())).page(1)

    expect(page.toView({ x: 50, y: 698, width: 40, height: 12 }, 2)).toEqual({
      left: 100,
      top: (800 - 710) * 2,
      width: 80,
      height: 24,
    })
  })

  it('그리기: 화면 배율 × 픽셀 비율로 그리고, canvas의 CSS 크기는 화면 배율로 둔다', async () => {
    const page = await (await loadPdf(new Uint8Array())).page(1)
    const canvas = document.createElement('canvas')

    const task = page.render(canvas, 0.5, 2)
    await task.done

    expect(canvas.width).toBe(600)
    expect(canvas.height).toBe(800)
    expect(canvas.style.width).toBe('300px')
    expect(canvas.style.height).toBe('400px')
    expect(fake.page.render).toHaveBeenCalledWith(
      expect.objectContaining({ canvas, viewport: expect.objectContaining({ width: 600 }) }),
    )
  })

  it('그리기를 취소하면 pdf.js 작업을 취소하고, 취소로 끝난 것은 오류로 보지 않는다', async () => {
    const page = await (await loadPdf(new Uint8Array())).page(1)
    fake.renderTask.promise = Promise.reject(
      Object.assign(new Error('Rendering cancelled'), { name: 'RenderingCancelledException' }),
    )

    const task = page.render(document.createElement('canvas'), 1, 1)
    task.cancel()

    expect(fake.renderTask.cancel).toHaveBeenCalled()
    await expect(task.done).resolves.toBeUndefined()
  })

  it('그리기의 다른 오류는 그대로 알린다', async () => {
    const page = await (await loadPdf(new Uint8Array())).page(1)
    fake.renderTask.promise = Promise.reject(new Error('broken'))

    await expect(page.render(document.createElement('canvas'), 1, 1).done).rejects.toThrow('broken')
  })

  it('닫으면 pdf.js 문서를 정리한다', async () => {
    const doc = await loadPdf(new Uint8Array())
    doc.destroy()
    expect(fake.loadingTask.destroy).toHaveBeenCalled()
  })

  // 리뷰 26 발견 2: 열지 못한 문서의 작업자가 패널을 닫아도 남았다
  it('열지 못하면 pdf.js 작업을 정리하고 오류를 그대로 알린다', async () => {
    const failing = {
      promise: Promise.reject(new Error('Invalid PDF structure')),
      destroy: vi.fn(),
    }
    fake.getDocument.mockReturnValueOnce(failing)

    await expect(loadPdf(new Uint8Array())).rejects.toThrow('Invalid PDF structure')
    expect(failing.destroy).toHaveBeenCalled()
  })
})
