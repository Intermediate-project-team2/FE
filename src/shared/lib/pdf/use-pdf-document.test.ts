import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { loadPdf, type PdfDocument } from './load-pdf'
import { usePdfDocument } from './use-pdf-document'

// phase 26: 받은 PDF(Blob)를 pdf.js 문서로 연다. 받기 전이면 불러오는 중, 열지 못하면 오류.
// PDF가 바뀌거나 화면을 떠나면 열었던 문서를 닫는다.
vi.mock('./load-pdf', () => ({ loadPdf: vi.fn() }))

const fakeDoc = (pageCount = 3): PdfDocument => ({
  pageCount,
  page: vi.fn(),
  destroy: vi.fn(),
})

beforeEach(() => {
  vi.mocked(loadPdf).mockReset()
})

// 실제로는 쿼리 캐시의 같은 Blob이 오므로, 테스트도 렌더마다 새 Blob을 만들지 않는다
describe('usePdfDocument', () => {
  it('PDF를 받기 전이면 불러오는 중', () => {
    const { result } = renderHook(() => usePdfDocument(undefined))
    expect(result.current).toEqual({ status: 'loading' })
    expect(loadPdf).not.toHaveBeenCalled()
  })

  it('받은 PDF의 바이트로 열어 문서를 돌려준다', async () => {
    const doc = fakeDoc()
    vi.mocked(loadPdf).mockResolvedValue(doc)
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'application/pdf' })

    const { result } = renderHook(() => usePdfDocument(blob))
    expect(result.current).toEqual({ status: 'loading' })

    await waitFor(() => expect(result.current).toEqual({ status: 'ready', doc }))
    expect(Array.from(vi.mocked(loadPdf).mock.calls[0]![0])).toEqual([1, 2, 3])
  })

  it('열지 못하면 오류', async () => {
    const error = new Error('Invalid PDF structure')
    vi.mocked(loadPdf).mockRejectedValue(error)

    const blob = new Blob(['x'])
    const { result } = renderHook(() => usePdfDocument(blob))

    await waitFor(() => expect(result.current).toEqual({ status: 'error', error }))
  })

  it('화면을 떠나면 문서를 닫는다', async () => {
    const doc = fakeDoc()
    vi.mocked(loadPdf).mockResolvedValue(doc)
    const blob = new Blob(['x'])
    const { result, unmount } = renderHook(() => usePdfDocument(blob))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    unmount()
    expect(doc.destroy).toHaveBeenCalled()
  })

  it('PDF가 바뀌면 앞 문서를 닫고 새로 연다', async () => {
    const first = fakeDoc(3)
    const second = fakeDoc(7)
    vi.mocked(loadPdf).mockResolvedValueOnce(first).mockResolvedValueOnce(second)
    const { result, rerender } = renderHook(({ data }) => usePdfDocument(data), {
      initialProps: { data: new Blob(['a']) },
    })
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', doc: first }))

    rerender({ data: new Blob(['b']) })

    await waitFor(() => expect(result.current).toEqual({ status: 'ready', doc: second }))
    expect(first.destroy).toHaveBeenCalled()
    expect(second.destroy).not.toHaveBeenCalled()
  })

  it('늦게 열린 앞 문서는 쓰지 않고 닫는다', async () => {
    const late = fakeDoc(3)
    let open!: (doc: PdfDocument) => void
    vi.mocked(loadPdf).mockReturnValueOnce(new Promise((resolve) => (open = resolve)))
    const blob = new Blob(['a'])
    const { result, unmount } = renderHook(() => usePdfDocument(blob))

    unmount()
    await act(async () => open(late))

    expect(late.destroy).toHaveBeenCalled()
    expect(result.current).toEqual({ status: 'loading' })
  })
})
