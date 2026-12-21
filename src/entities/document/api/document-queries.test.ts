import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/shared/api'

import { documentMetadataQuery, documentRawQuery } from './document-queries'

/** 다시 시도하지 않는 쿼리 캐시. 실패 응답을 바로 본다 */
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

/** fetch가 JSON을 돌려주게 한다. 부른 주소를 보려고 mock을 돌려준다 */
function respondJson(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => Response.json(body, { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const calledPath = (fetchMock: ReturnType<typeof respondJson>) =>
  new URL((fetchMock.mock.calls[0] as unknown as [URL])[0]).pathname

/** 계약 Draft v6 10번 Case 1 (R023) */
const R023 = {
  doc_id: 'R023',
  duplicate_of: null,
  file_name: '가온시청_스마트 가로등 통합관제.hwp',
  agency: '가온시청',
  project_name: '스마트 가로등 통합관제',
  category: '신규구축',
  domain: ['교통', '재난·안전'],
  tech_tags: ['관제·모니터링', 'IoT·센서'],
  keywords: ['스마트 가로등', '통합관제', '원격 제어', 'IoT', '개인정보 암호화'],
  budget_krw: 350000000,
  budget_type: '사업예산',
  vat_included: true,
  budget_page: 12,
  budget_quote: '사업예산: 350,000,000원 (VAT 포함)',
  duration_days: 240,
  duration_basis: '계약일 기준',
  duration_text: '계약일로부터 8개월',
  duration_page: 2,
  bid_deadline_date: '2027-01-05',
  bid_deadline_time: '17:00:00',
  bid_deadline_raw: '2027-01-05T17:00',
  deadline_page: 3,
  deadline_quote: '제출마감: 2027년 1월 5일 17시',
  deadline_source: '문서',
  notice_no: '20261201234',
  notice_date: '2026-12-01',
}

/** 계약 Draft v6 10번 Case 2 (R047): 없는 값은 null, tech_tags는 [] */
const R047 = {
  doc_id: 'R047',
  duplicate_of: null,
  file_name: '나래대학교_학사정보시스템 고도화.hwp',
  agency: '나래대학교',
  project_name: '학사정보시스템 고도화',
  category: '고도화',
  domain: ['교육'],
  tech_tags: [],
  keywords: ['학사정보', '수강신청', '성적', '장학', '통합 화면'],
  budget_krw: null,
  budget_type: null,
  vat_included: null,
  budget_page: null,
  budget_quote: null,
  duration_days: null,
  duration_basis: null,
  duration_text: null,
  duration_page: null,
  bid_deadline_date: null,
  bid_deadline_time: null,
  bid_deadline_raw: null,
  deadline_page: null,
  deadline_quote: null,
  deadline_source: null,
  notice_no: null,
  notice_date: null,
}

// phase 13·17: 계약 10번 GET /documents/{doc_id}/metadata (Draft v6, BE PR #22)
describe('documentMetadataQuery', () => {
  it('v6 응답을 화면용(camelCase)으로 바꾼다. 마감은 날짜와 시각을 합친다. 문서 id는 경로 한 칸으로 인코딩한다 (Case 1)', async () => {
    const fetchMock = respondJson(R023)

    const metadata = await client().fetchQuery(documentMetadataQuery('a/b'))

    expect(calledPath(fetchMock)).toBe('/api/documents/a%2Fb/metadata')
    expect(metadata).toEqual({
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
    })
  })

  it('없는 값은 null, 빈 목록은 []다 (Case 2)', async () => {
    respondJson(R047)

    const metadata = await client().fetchQuery(documentMetadataQuery('R047'))

    expect(metadata).toEqual({
      docId: 'R047',
      projectName: '학사정보시스템 고도화',
      agency: '나래대학교',
      category: '고도화',
      domain: ['교육'],
      techTags: [],
      keywords: ['학사정보', '수강신청', '성적', '장학', '통합 화면'],
      noticeNo: null,
      noticeDate: null,
      budget: null,
      vatIncluded: null,
      budgetPage: null,
      durationText: null,
      durationDays: null,
      durationPage: null,
      deadline: null,
      deadlinePage: null,
      deadlineSource: null,
    })
  })

  // phase 18: BE PR #23 샘플 R052처럼 마감을 나라장터에서 가져오면 쪽이 없고 출처가 `나라장터`다
  it('마감을 가져온 곳(deadline_source)을 그대로 두고, 빠지면 null이다', async () => {
    respondJson({ ...R023, deadline_page: null, deadline_source: '나라장터' })
    const fromNara = await client().fetchQuery(documentMetadataQuery('R052'))
    expect(fromNara.deadlineSource).toBe('나라장터')
    expect(fromNara.deadlinePage).toBeNull()

    const withoutSource: Record<string, unknown> = { ...R023 }
    delete withoutSource.deadline_source
    respondJson(withoutSource)
    expect((await client().fetchQuery(documentMetadataQuery('R023'))).deadlineSource).toBeNull()
  })

  it('날짜만 아는 마감은 날짜만, 날짜가 없으면 시각이 있어도 null이다', async () => {
    respondJson({ ...R023, bid_deadline_time: null })
    expect((await client().fetchQuery(documentMetadataQuery('R023'))).deadline).toBe('2027-01-05')

    respondJson({ ...R023, bid_deadline_date: null })
    expect((await client().fetchQuery(documentMetadataQuery('R023'))).deadline).toBeNull()
  })

  it('목록 값이 null이거나 빠져도 []로 받는다', async () => {
    const withoutDomain: Record<string, unknown> = { ...R023, tech_tags: null }
    delete withoutDomain.domain
    respondJson(withoutDomain)

    const metadata = await client().fetchQuery(documentMetadataQuery('R023'))

    expect(metadata.domain).toEqual([])
    expect(metadata.techTags).toEqual([])
    expect(metadata.keywords).toHaveLength(5)
  })

  it('공고가 없으면(404) BE 코드가 ApiError.code다 (Case 3)', async () => {
    respondJson({ code: 'NOT_FOUND', message: '공고를 찾을 수 없습니다.' }, 404)

    const error = await client()
      .fetchQuery(documentMetadataQuery('R999'))
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND' })
  })

  it('문서마다 키가 다르고, 받은 정보는 다시 받지 않는다', () => {
    const query = documentMetadataQuery('R023')

    expect(query.queryKey).toEqual(['documents', 'R023', 'metadata'])
    expect(documentMetadataQuery('R031').queryKey).not.toEqual(query.queryKey)
    expect(query.staleTime).toBe(Infinity)
  })
})

// phase 08: 계약 7번 GET /documents/{doc_id}/raw를 Blob으로 받아 패널 iframe에 넣는다.
describe('documentRawQuery', () => {
  it('공고 PDF를 Blob으로 받는다. 문서 id는 경로 한 칸으로 인코딩한다', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response('%PDF-1.4', { status: 200, headers: { 'Content-Type': 'application/pdf' } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const blob = await new QueryClient().fetchQuery(documentRawQuery('a/b'))

    await expect(blob.text()).resolves.toBe('%PDF-1.4')
    const url = new URL((fetchMock.mock.calls[0] as unknown as [URL])[0])
    expect(url.pathname).toBe('/api/documents/a%2Fb/raw')
  })

  it('문서마다 키가 다르고, 받은 PDF는 다시 받지 않는다', () => {
    const query = documentRawQuery('R023')

    expect(query.queryKey).toEqual(['documents', 'R023', 'raw'])
    expect(documentRawQuery('R031').queryKey).not.toEqual(query.queryKey)
    expect(query.staleTime).toBe(Infinity)
  })
  // 리뷰 08: blob: 주소는 앱과 같은 출처라, HTML이 오면 iframe 안에서 앱 권한으로 스크립트가 돈다.
  // 응답 형식과 상관없이 PDF로 다뤄서 브라우저가 PDF 뷰어로만 연다.
  it('응답의 Content-Type이 무엇이든 PDF 형식의 Blob이다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('<script>alert(1)</script>', {
            status: 200,
            headers: { 'Content-Type': 'text/html' },
          }),
      ),
    )

    const blob = await new QueryClient().fetchQuery(documentRawQuery('R023'))

    expect(blob.type).toBe('application/pdf')
  })
})
