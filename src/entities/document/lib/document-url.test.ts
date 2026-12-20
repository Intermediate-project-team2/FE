import { describe, expect, it } from 'vitest'

import { documentPdfUrl, panelPdfUrl } from './document-url'

// 계약 v2 7번 GET /documents/{doc_id}/raw. 브라우저 내장 PDF 뷰어로 열고 #page=N으로 쪽을 옮긴다.
describe('documentPdfUrl', () => {
  it('기본 주소 /api 아래의 원문 PDF 주소이고, 쪽은 #page=N', () => {
    const url = new URL(documentPdfUrl('R023', 12))

    expect(url.origin).toBe(window.location.origin)
    expect(url.pathname).toBe('/api/documents/R023/raw')
    expect(url.search).toBe('')
    expect(url.hash).toBe('#page=12')
  })

  it('page가 null이면 #page를 붙이지 않는다 (첫 쪽)', () => {
    const url = new URL(documentPdfUrl('R023', null))

    expect(url.pathname).toBe('/api/documents/R023/raw')
    expect(url.hash).toBe('')
  })

  it('문서 id의 / ? # 은 경로 한 칸으로 인코딩한다', () => {
    const url = new URL(documentPdfUrl('a/b?c#d', 1))

    expect(url.pathname).toBe('/api/documents/a%2Fb%3Fc%23d/raw')
    expect(url.search).toBe('')
    expect(url.hash).toBe('#page=1')
  })
})

// phase 08: 패널은 받은 PDF의 blob: 주소에 쪽을 붙이고, 좁은 패널이라 뷰어의 쪽 미리보기 열을 숨긴다.
describe('panelPdfUrl', () => {
  it('주소 뒤에 #page=N&navpanes=0을 붙인다', () => {
    expect(panelPdfUrl('blob:http://localhost/1', 12)).toBe(
      'blob:http://localhost/1#page=12&navpanes=0',
    )
  })

  it('page가 null이면 쪽 없이 미리보기 열만 숨긴다 (첫 쪽)', () => {
    expect(panelPdfUrl('blob:http://localhost/1', null)).toBe('blob:http://localhost/1#navpanes=0')
  })
})
