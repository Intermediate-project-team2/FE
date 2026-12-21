/**
 * 계약 10번 `GET /documents/{doc_id}/metadata` 응답 (Draft v6, BE PR #22). key는 데이터 파트의 CSV 열 이름이다.
 * 모든 key가 오고 없는 값은 null, 목록은 `[]`다. 화면에 쓰는 key만 적는다(`budget_quote` 등 나머지는 받지만 쓰지 않는다).
 */
export type DocumentMetadataDto = {
  doc_id: string
  agency: string
  project_name: string
  /** 사업 유형. 값 하나(`컨설팅·PMC`도 한 값) */
  category: string
  domain?: string[] | null
  tech_tags?: string[] | null
  keywords?: string[] | null
  /** 원 단위 정수 */
  budget_krw?: number | null
  vat_included?: boolean | null
  /** PDF 쪽(1부터) */
  budget_page?: number | null
  /** 사업기간(일). 데이터 파트 값에 개월 × 30이 섞여 있어 `duration_text`를 먼저 쓴다 */
  duration_days?: number | null
  duration_text?: string | null
  duration_page?: number | null
  /** `YYYY-MM-DD`, KST */
  bid_deadline_date?: string | null
  /** `HH:MM:SS`, KST. 날짜만 아는 마감은 null */
  bid_deadline_time?: string | null
  deadline_page?: number | null
  /** 마감을 가져온 곳. `문서` 또는 `나라장터`(공고 문서에 없어 쪽이 없음, phase 18) */
  deadline_source?: string | null
  notice_no?: string | null
  /** `YYYY-MM-DD` */
  notice_date?: string | null
}

/** 공고 기본 정보 (화면용). 쪽은 PDF 쪽(1부터)이다 */
export type DocumentMetadata = {
  docId: string
  projectName: string
  agency: string
  category: string
  domain: string[]
  techTags: string[]
  keywords: string[]
  noticeNo: string | null
  noticeDate: string | null
  budget: number | null
  vatIncluded: boolean | null
  budgetPage: number | null
  durationText: string | null
  durationDays: number | null
  durationPage: number | null
  /** 마감(KST). 시각까지 알면 `2027-01-05T17:00:00`(오프셋 없음), 날짜만이면 `2027-01-05` */
  deadline: string | null
  deadlinePage: number | null
  /** 마감을 가져온 곳(`문서`, `나라장터`). 모르면 null */
  deadlineSource: string | null
}

/**
 * 요약 항목 하나. `values`가 비면 "문서에 없음", `page`는 PDF 쪽(1부터)이다.
 * `note`는 값이 어디서 왔는지 덧붙이는 짧은 글자(나라장터 마감의 "나라장터 기준", phase 18)다.
 */
export type SummaryItem = {
  label: string
  values: string[]
  page: number | null
  note: string | null
}
