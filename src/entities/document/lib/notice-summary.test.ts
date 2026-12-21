import { describe, expect, it } from 'vitest'

import type { DocumentMetadata } from '../model/types'
import { noticeSummary } from './notice-summary'

/** 계약 Draft v6 10번 Case 1 (R023)을 화면용으로 바꾼 값 */
const R023: DocumentMetadata = {
  docId: 'R023',
  projectName: '스마트 가로등 통합관제',
  agency: '가온시청',
  category: '신규구축',
  domain: ['교통', '재난·안전'],
  techTags: ['관제·모니터링', 'IoT·센서'],
  keywords: ['스마트 가로등', '통합관제', '원격 제어', 'IoT', '개인정보 암호화'],
  noticeNo: '20261201234',
  noticeDate: '2026-12-01',
  budget: 350000000,
  vatIncluded: true,
  budgetPage: 12,
  durationText: '계약일로부터 8개월',
  durationDays: 240,
  durationPage: 2,
  deadline: '2027-01-05T17:00:00',
  deadlinePage: 3,
  deadlineSource: '문서',
}

/** BE PR #23 샘플 R052: 마감을 나라장터에서 가져와 쪽이 없다 */
const FROM_NARA: DocumentMetadata = {
  ...R023,
  deadline: '2027-01-20T10:00:00',
  deadlinePage: null,
  deadlineSource: '나라장터',
}

// phase 17: 요약 칸은 11번(아직 BE mock) 대신 metadata의 예산·사업기간·제출마감이다.
describe('noticeSummary', () => {
  it('예산·사업기간·제출마감 세 항목을 값과 PDF 쪽으로 만든다 (Case 1)', () => {
    expect(noticeSummary(R023)).toEqual([
      { label: '예산', values: ['350,000,000원 (VAT 포함)'], page: 12, note: null },
      { label: '사업기간', values: ['계약일로부터 8개월'], page: 2, note: null },
      { label: '제출마감', values: ['2027년 1월 5일 17:00'], page: 3, note: null },
    ])
  })

  it('값이 없으면 빈 목록("문서에 없음"), 쪽이 없으면 null이다 (Case 2)', () => {
    const empty: DocumentMetadata = {
      ...R023,
      budget: null,
      vatIncluded: null,
      budgetPage: null,
      durationText: null,
      durationDays: null,
      durationPage: null,
      deadline: null,
      deadlinePage: null,
      deadlineSource: null,
    }

    expect(noticeSummary(empty)).toEqual([
      { label: '예산', values: [], page: null, note: null },
      { label: '사업기간', values: [], page: null, note: null },
      { label: '제출마감', values: [], page: null, note: null },
    ])
  })

  it('사업기간 원문이 없고 일수만 있으면 일수를 쓴다', () => {
    const [, duration] = noticeSummary({ ...R023, durationText: null, durationPage: null })

    expect(duration).toEqual({ label: '사업기간', values: ['240일'], page: null, note: null })
  })

  it('날짜만 아는 마감은 날짜만, VAT를 모르는 예산은 꼬리 없이 쓴다', () => {
    const [budget, , deadline] = noticeSummary({
      ...R023,
      vatIncluded: null,
      deadline: '2027-01-07',
    })

    expect(budget?.values).toEqual(['350,000,000원'])
    expect(deadline?.values).toEqual(['2027년 1월 7일'])
  })

  // phase 18: 공고 문서가 아니라 나라장터에서 가져온 마감은 어디서 온 값인지 적는다
  it('나라장터에서 가져온 마감은 "나라장터 기준"을 붙이고, 예산·사업기간에는 붙이지 않는다', () => {
    const [budget, duration, deadline] = noticeSummary(FROM_NARA)

    expect(deadline).toEqual({
      label: '제출마감',
      values: ['2027년 1월 20일 10:00'],
      page: null,
      note: '나라장터 기준',
    })
    expect(budget?.note).toBeNull()
    expect(duration?.note).toBeNull()
  })

  it('마감이 없거나, 출처가 문서·없음·모르는 값이면 "나라장터 기준"을 붙이지 않는다', () => {
    const noteOf = (notice: DocumentMetadata) => noticeSummary(notice)[2]?.note

    expect(noteOf({ ...FROM_NARA, deadline: null })).toBeNull()
    expect(noteOf({ ...FROM_NARA, deadlineSource: null })).toBeNull()
    expect(noteOf({ ...FROM_NARA, deadlineSource: '조달청' })).toBeNull()
  })
})
