import { queryOptions } from '@tanstack/react-query'

import { apiClient } from '@/shared/api'

/**
 * 공고 원문 PDF (계약 7번 `GET /documents/{doc_id}/raw`, M2). 출처 원문 패널이 Blob으로 받아 `blob:` 주소로 보인다.
 * iframe에 BE 주소를 바로 넣지 않는 것은 404·401을 패널 안 문구로 보이고 목 API로도 열기 위해서다 (phase 08).
 * 원문은 바뀌지 않으므로 다시 받지 않는다.
 * 응답 형식과 상관없이 PDF로 다룬다. `blob:` 주소는 앱과 같은 출처라, HTML이 오면(잘못된 Content-Type, 프록시 오류 화면)
 * iframe 안에서 앱 권한으로 스크립트가 돈다. PDF로 두면 브라우저가 PDF 뷰어로만 연다 (리뷰 08).
 */
export function documentRawQuery(docId: string) {
  return queryOptions({
    queryKey: ['documents', docId, 'raw'],
    queryFn: async () => {
      const blob = await apiClient.getBlob(`/documents/${encodeURIComponent(docId)}/raw`)
      return new Blob([blob], { type: 'application/pdf' })
    },
    staleTime: Infinity,
  })
}
