/** 계약 10번 `GET /documents/{doc_id}/metadata` 응답. ⭕ 칸은 null이거나 빠질 수 있다 */
export type DocumentMetadataDto = {
  doc_id: string
  notice_number?: string | null
  title: string
  organization: string
  /** 원 단위 정수. 0·1 같은 무효값은 null */
  budget?: number | null
  /** `YYYY-MM-DD` */
  published_at?: string | null
  /** KST 시각(`…T17:00:00+09:00`). 원문에 날짜만 있으면 `YYYY-MM-DD` */
  deadline_at?: string | null
}

/** 공고 기본 정보 (화면용) */
export type DocumentMetadata = {
  docId: string
  noticeNumber: string | null
  title: string
  organization: string
  budget: number | null
  publishedAt: string | null
  deadlineAt: string | null
}

/** 계약 11번 `GET /documents/{doc_id}/summary` 응답 */
export type DocumentSummaryDto = {
  items: { label: string; values: string[]; page?: number | null }[]
}

/** 요약 항목 하나. `values`가 비면 "문서에 없음", `page`는 PDF 쪽(1부터)이다 */
export type SummaryItem = {
  label: string
  values: string[]
  page: number | null
}
