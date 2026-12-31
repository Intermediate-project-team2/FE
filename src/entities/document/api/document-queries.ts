import { queryOptions } from '@tanstack/react-query'

import { apiClient } from '@/shared/api'

import type { DocumentMetadata, DocumentMetadataDto } from '../model/types'

const documentPath = (docId: string, rest: string) =>
  `/documents/${encodeURIComponent(docId)}/${rest}`

/** 마감 날짜와 시각을 합친다. 오프셋을 붙이지 않는다(`formatDeadline`이 KST로 본다). 날짜가 없으면 마감도 없다 */
function deadlineOf({ bid_deadline_date: date, bid_deadline_time: time }: DocumentMetadataDto) {
  if (!date) return null
  return time ? `${date}T${time}` : date
}

/**
 * 공고 기본 정보 (계약 10번 `GET /documents/{doc_id}/metadata`, Draft v6, phase 13·17). 공고는 바뀌지 않는다고 보고 다시 받지 않는다.
 * 없으면 404 `NOT_FOUND`(`ApiError.code`).
 */
export function documentMetadataQuery(docId: string) {
  return queryOptions({
    queryKey: ['documents', docId, 'metadata'],
    queryFn: async (): Promise<DocumentMetadata> => {
      const dto = await apiClient.get<DocumentMetadataDto>(documentPath(docId, 'metadata'))
      return {
        docId: dto.doc_id,
        projectName: dto.project_name,
        agency: dto.agency,
        category: dto.category,
        // 계약은 늘 목록이지만, 빠지거나 null이어도 화면이 깨지지 않게 받는 쪽에서 막는다
        domain: dto.domain ?? [],
        techTags: dto.tech_tags ?? [],
        keywords: dto.keywords ?? [],
        noticeNo: dto.notice_no ?? null,
        noticeDate: dto.notice_date ?? null,
        budget: dto.budget_krw ?? null,
        vatIncluded: dto.vat_included ?? null,
        budgetPage: dto.budget_page ?? null,
        durationText: dto.duration_text ?? null,
        durationDays: dto.duration_days ?? null,
        durationPage: dto.duration_page ?? null,
        deadline: deadlineOf(dto),
        deadlinePage: dto.deadline_page ?? null,
        deadlineSource: dto.deadline_source ?? null,
      }
    },
    staleTime: Infinity,
  })
}

/**
 * 공고 원문 PDF (계약 7번 `GET /documents/{doc_id}/raw`, M2). 출처 원문 패널이 Blob으로 받아 pdf.js로 그린다 (phase 26).
 * 앱이 직접 받는 것은 404·401을 패널 안 문구로 보이고 목 API로도 열기 위해서다 (phase 08).
 * 원문은 바뀌지 않으므로 다시 받지 않는다.
 * 응답 형식과 상관없이 PDF로 다룬다 (리뷰 08). pdf.js는 바이트만 읽어 형식과 상관없지만, PDF가 아닌 응답이 오면
 * 문서를 열지 못해 "원문을 표시하지 못했습니다"가 된다.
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
