import { apiUrl } from '@/shared/api'

/**
 * 공고 원문 PDF 주소 (계약 v2 7번 `GET /documents/{doc_id}/raw`). 새 탭의 브라우저 내장 뷰어로 열고
 * `#page=N`으로 쪽을 옮긴다. page가 null이면 첫 쪽이라 붙이지 않는다.
 */
export function documentPdfUrl(docId: string, page: number | null) {
  const url = apiUrl(`/documents/${encodeURIComponent(docId)}/raw`)
  if (page !== null) url.hash = `page=${page}`
  return url.href
}

/**
 * 출처 원문 패널의 iframe 주소 (phase 08). 받은 PDF의 `blob:` 주소에 `#page=N`(null이면 첫 쪽)을 붙이고,
 * `navpanes=0`으로 Chromium 내장 뷰어의 쪽 미리보기 열을 숨긴다. 패널이 좁아서 열이 PDF 폭의 반을 차지한다.
 */
export function panelPdfUrl(url: string, page: number | null) {
  return `${url}#${page === null ? '' : `page=${page}&`}navpanes=0`
}
