import { useEffect, useState } from 'react'

import type { PdfDocument, PdfPage, PdfTextItem } from './load-pdf'

export type PdfPageState =
  | { status: 'loading' }
  | { status: 'ready'; page: PdfPage; items: PdfTextItem[] }
  | { status: 'error'; error: unknown }

/** 어느 문서의 몇 쪽 결과인지 함께 둔다. 쪽이 바뀌면 렌더 중에 '불러오는 중'으로 본다 */
type Loaded = {
  doc: PdfDocument
  pageNumber: number
  state: Exclude<PdfPageState, { status: 'loading' }>
}

/** 열린 문서에서 한 쪽과 그 쪽의 글자 조각을 받는다 (phase 26). 쪽이 바뀌면 다시 받고, 늦게 온 앞 쪽은 버린다 */
export function usePdfPage(doc: PdfDocument, pageNumber: number): PdfPageState {
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    let active = true
    doc
      .page(pageNumber)
      .then(async (page) => ({ status: 'ready' as const, page, items: await page.textItems() }))
      .then(
        (state) => active && setLoaded({ doc, pageNumber, state }),
        (error: unknown) =>
          active && setLoaded({ doc, pageNumber, state: { status: 'error', error } }),
      )
    return () => {
      active = false
    }
  }, [doc, pageNumber])

  return loaded !== null && loaded.doc === doc && loaded.pageNumber === pageNumber
    ? loaded.state
    : { status: 'loading' }
}
