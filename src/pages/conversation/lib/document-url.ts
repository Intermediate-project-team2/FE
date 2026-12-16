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
