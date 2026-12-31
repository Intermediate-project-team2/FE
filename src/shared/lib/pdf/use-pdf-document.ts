import { useEffect, useState } from 'react'

import { loadPdf, type PdfDocument } from './load-pdf'

export type PdfDocumentState =
  | { status: 'loading' }
  | { status: 'ready'; doc: PdfDocument }
  | { status: 'error'; error: unknown }

/** 어느 Blob에서 연 결과인지 함께 둔다. Blob이 바뀌면 렌더 중에 '불러오는 중'으로 본다 */
type Opened = { data: Blob; state: Exclude<PdfDocumentState, { status: 'loading' }> }

/**
 * 받은 PDF(Blob)를 pdf.js 문서로 연다 (phase 26). 받기 전이면 불러오는 중, 열지 못하면 오류다.
 * PDF가 바뀌거나 화면을 떠나면 연 문서를 닫고, 그 뒤에 늦게 열린 문서는 쓰지 않고 닫는다.
 */
export function usePdfDocument(data: Blob | undefined): PdfDocumentState {
  const [opened, setOpened] = useState<Opened | null>(null)

  useEffect(() => {
    if (data === undefined) return
    let active = true
    let doc: PdfDocument | undefined
    data
      .arrayBuffer()
      .then((buffer) => loadPdf(new Uint8Array(buffer)))
      .then(
        (loaded) => {
          if (!active) {
            loaded.destroy()
            return
          }
          doc = loaded
          setOpened({ data, state: { status: 'ready', doc: loaded } })
        },
        (error: unknown) => {
          if (active) setOpened({ data, state: { status: 'error', error } })
        },
      )
    return () => {
      active = false
      doc?.destroy()
    }
  }, [data])

  return opened !== null && opened.data === data ? opened.state : { status: 'loading' }
}
