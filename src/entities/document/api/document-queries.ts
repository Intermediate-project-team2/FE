import { queryOptions } from '@tanstack/react-query'

import { ApiError, apiClient } from '@/shared/api'

import type {
  DocumentMetadata,
  DocumentMetadataDto,
  DocumentSummaryDto,
  SummaryItem,
} from '../model/types'

const documentPath = (docId: string, rest: string) =>
  `/documents/${encodeURIComponent(docId)}/${rest}`

/**
 * 공고 기본 정보 (계약 10번 `GET /documents/{doc_id}/metadata`, phase 13). 공고는 바뀌지 않는다고 보고 다시 받지 않는다.
 * 없으면 404 `NOT_FOUND`(`ApiError.code`).
 */
export function documentMetadataQuery(docId: string) {
  return queryOptions({
    queryKey: ['documents', docId, 'metadata'],
    queryFn: async (): Promise<DocumentMetadata> => {
      const dto = await apiClient.get<DocumentMetadataDto>(documentPath(docId, 'metadata'))
      return {
        docId: dto.doc_id,
        noticeNumber: dto.notice_number ?? null,
        title: dto.title,
        organization: dto.organization,
        budget: dto.budget ?? null,
        publishedAt: dto.published_at ?? null,
        deadlineAt: dto.deadline_at ?? null,
      }
    },
    staleTime: Infinity,
  })
}

/**
 * 공고 요약 항목 (계약 11번 `GET /documents/{doc_id}/summary`, phase 13). 배열 순서대로 보인다.
 * 요약이 아직 없으면 404 `SUMMARY_NOT_FOUND`(`isSummaryMissing`), 공고가 없으면 404 `NOT_FOUND`다.
 */
export function documentSummaryQuery(docId: string) {
  return queryOptions({
    queryKey: ['documents', docId, 'summary'],
    queryFn: async (): Promise<SummaryItem[]> => {
      const dto = await apiClient.get<DocumentSummaryDto>(documentPath(docId, 'summary'))
      return dto.items.map(({ label, values, page }) => ({ label, values, page: page ?? null }))
    },
    staleTime: Infinity,
  })
}

/** 요약이 아직 준비되지 않았다는 응답인지 (계약 11번 Case 2). 오류가 아니라 흐린 안내로 보인다 */
export function isSummaryMissing(error: unknown) {
  return error instanceof ApiError && error.code === 'SUMMARY_NOT_FOUND'
}

/**
 * 공고 원문 PDF (계약 7번 `GET /documents/{doc_id}/raw`, M2). 출처 원문 패널과 공고 화면이 Blob으로 받아 `blob:` 주소로 보인다.
 * iframe에 BE 주소를 바로 넣지 않는 것은 404·401을 패널 안 문구로 보이고 목 API로도 열기 위해서다 (phase 08).
 * 원문은 바뀌지 않으므로 다시 받지 않는다.
 * 응답 형식과 상관없이 PDF로 다룬다. `blob:` 주소는 앱과 같은 출처라, HTML이 오면(잘못된 Content-Type, 프록시 오류 화면)
 * iframe 안에서 앱 권한으로 스크립트가 돈다. PDF로 두면 브라우저가 PDF 뷰어로만 연다 (리뷰 08).
 */
export function documentRawQuery(docId: string) {
  return queryOptions({
    queryKey: ['documents', docId, 'raw'],
    queryFn: async () => {
      const blob = await apiClient.getBlob(documentPath(docId, 'raw'))
      return new Blob([blob], { type: 'application/pdf' })
    },
    staleTime: Infinity,
  })
}
