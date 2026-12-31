import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { PdfDocument, PdfPage, PdfTextItem } from './load-pdf'
import { usePdfPage } from './use-pdf-page'

// phase 26: 열린 문서에서 한 쪽과 그 쪽의 글자 조각을 받는다. 쪽이 바뀌면 다시 받는다.
const item = (str: string): PdfTextItem => ({
  str,
  transform: [1, 0, 0, 1, 0, 0],
  width: 1,
  height: 1,
})

function fakeDoc(textOf: (n: number) => string): PdfDocument {
  return {
    pageCount: 40,
    destroy: vi.fn(),
    page: vi.fn(async (n: number): Promise<PdfPage> => ({
      width: 600,
      height: 800,
      textItems: async () => [item(textOf(n))],
      render: () => ({ done: Promise.resolve(), cancel: () => {} }),
      toView: () => ({ left: 0, top: 0, width: 0, height: 0 }),
    })),
  }
}

describe('usePdfPage', () => {
  it('처음에는 불러오는 중, 받으면 쪽과 글자 조각', async () => {
    const doc = fakeDoc((n) => `${n}쪽 글`)
    const { result } = renderHook(() => usePdfPage(doc, 12))
    expect(result.current.status).toBe('loading')

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(doc.page).toHaveBeenCalledWith(12)
    if (result.current.status !== 'ready') throw new Error('not ready')
    expect(result.current.page.width).toBe(600)
    expect(result.current.items).toEqual([item('12쪽 글')])
  })

  it('쪽이 바뀌면 그 쪽을 받는다', async () => {
    const doc = fakeDoc((n) => `${n}쪽 글`)
    const { result, rerender } = renderHook(({ n }) => usePdfPage(doc, n), {
      initialProps: { n: 12 },
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))

    rerender({ n: 13 })

    await waitFor(() =>
      expect(result.current.status === 'ready' && result.current.items).toEqual([item('13쪽 글')]),
    )
  })

  it('쪽을 받지 못하면 오류', async () => {
    const error = new Error('Invalid page request')
    const doc = { ...fakeDoc(() => ''), page: vi.fn(async () => Promise.reject(error)) }

    const { result } = renderHook(() => usePdfPage(doc, 99))

    await waitFor(() => expect(result.current).toEqual({ status: 'error', error }))
  })
})
