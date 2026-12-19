// 공고 기본 정보·요약 목 (계약 Draft v5 10·11번, phase 13). 값은 계약의 Case를 그대로 옮겼다.
// R031은 견본 답(비교)의 출처라, 목에서 마감 날짜만·요약 없음 화면을 볼 수 있다.

/** 10번 응답 (Case 1·2·3). 여기에 없는 공고는 404 NOT_FOUND */
export const DOCUMENT_METADATA: Record<string, Record<string, unknown>> = {
  R023: {
    doc_id: 'R023',
    notice_number: '20261201234',
    title: '스마트 가로등 통합관제',
    organization: '가온시청',
    budget: 350000000,
    published_at: '2026-12-01',
    deadline_at: '2027-01-05T17:00:00+09:00',
  },
  R031: {
    doc_id: 'R031',
    notice_number: '20261203456',
    title: '스마트 가로등 유지보수',
    organization: '가온시청',
    budget: 120000000,
    published_at: '2026-12-03',
    deadline_at: '2027-01-07',
  },
  R047: {
    doc_id: 'R047',
    notice_number: null,
    title: '학사정보시스템 고도화',
    organization: '나래대학교',
    budget: null,
    published_at: null,
    deadline_at: null,
  },
}

/** 11번 응답 (Case 1). 기본 정보는 있는데 여기에 없으면 404 SUMMARY_NOT_FOUND (Case 2, 계약 TC-DOC-05) */
export const DOCUMENT_SUMMARY: Record<string, { items: unknown[] }> = {
  R023: {
    items: [
      { label: '예산', values: ['350,000,000원 (VAT 포함)'], page: 12 },
      { label: '사업기간', values: ['계약일로부터 8개월'], page: 2 },
      { label: '제출마감', values: ['2027-01-05 17:00'], page: 3 },
      { label: '제출방식', values: ['나라장터 전자 제출'], page: 5 },
      { label: '참가자격', values: [], page: null },
      {
        label: '요구조건',
        values: ['가로등 2,000개 원격 제어', '24시간 관제 화면 구축', '개인정보 암호화'],
        page: 14,
      },
      { label: '평가방식', values: ['기술 90%, 가격 10%'], page: 40 },
    ],
  },
}
