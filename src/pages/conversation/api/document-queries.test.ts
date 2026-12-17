import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { documentRawQuery } from './document-queries'

// phase 08: 계약 7번 GET /documents/{doc_id}/raw를 Blob으로 받아 패널 iframe에 넣는다.
describe('documentRawQuery', () => {
  it('공고 PDF를 Blob으로 받는다. 문서 id는 경로 한 칸으로 인코딩한다', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response('%PDF-1.4', { status: 200, headers: { 'Content-Type': 'application/pdf' } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const blob = await new QueryClient().fetchQuery(documentRawQuery('a/b'))

    await expect(blob.text()).resolves.toBe('%PDF-1.4')
    const url = new URL((fetchMock.mock.calls[0] as unknown as [URL])[0])
    expect(url.pathname).toBe('/api/documents/a%2Fb/raw')
  })

  it('문서마다 키가 다르고, 받은 PDF는 다시 받지 않는다', () => {
    const query = documentRawQuery('R023')

    expect(query.queryKey).toEqual(['documents', 'R023', 'raw'])
    expect(documentRawQuery('R031').queryKey).not.toEqual(query.queryKey)
    expect(query.staleTime).toBe(Infinity)
  })
  // 리뷰 08: blob: 주소는 앱과 같은 출처라, HTML이 오면 iframe 안에서 앱 권한으로 스크립트가 돈다.
  // 응답 형식과 상관없이 PDF로 다뤄서 브라우저가 PDF 뷰어로만 연다.
  it('응답의 Content-Type이 무엇이든 PDF 형식의 Blob이다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('<script>alert(1)</script>', {
            status: 200,
            headers: { 'Content-Type': 'text/html' },
          }),
      ),
    )

    const blob = await new QueryClient().fetchQuery(documentRawQuery('R023'))

    expect(blob.type).toBe('application/pdf')
  })
})
