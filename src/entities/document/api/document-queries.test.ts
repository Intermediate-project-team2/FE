import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/shared/api'

import {
  documentMetadataQuery,
  documentRawQuery,
  documentSummaryQuery,
  isSummaryMissing,
} from './document-queries'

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

// phase 13: 계약 10번 GET /documents/{doc_id}/metadata
describe('documentMetadataQuery', () => {
  it('기본 정보를 받아 화면용(camelCase)으로 바꾼다. 문서 id는 경로 한 칸으로 인코딩한다 (Case 1)', async () => {
    const fetchMock = respondJson({
      doc_id: 'R023',
      notice_number: '20261201234',
      title: '스마트 가로등 통합관제',
      organization: '가온시청',
      budget: 350000000,
      published_at: '2026-12-01',
      deadline_at: '2027-01-05T17:00:00+09:00',
    })

    const metadata = await client().fetchQuery(documentMetadataQuery('a/b'))

    expect(calledPath(fetchMock)).toBe('/api/documents/a%2Fb/metadata')
    expect(metadata).toEqual({
      docId: 'R023',
      noticeNumber: '20261201234',
      title: '스마트 가로등 통합관제',
      organization: '가온시청',
      budget: 350000000,
      publishedAt: '2026-12-01',
      deadlineAt: '2027-01-05T17:00:00+09:00',
    })
  })

  it('값이 null이거나 빠져 있으면 null이다 (Case 3)', async () => {
    respondJson({
      doc_id: 'R047',
      notice_number: null,
      title: '학사정보시스템 고도화',
      organization: '나래대학교',
      budget: null,
    })

    const metadata = await client().fetchQuery(documentMetadataQuery('R047'))

    expect(metadata).toEqual({
      docId: 'R047',
      noticeNumber: null,
      title: '학사정보시스템 고도화',
      organization: '나래대학교',
      budget: null,
      publishedAt: null,
      deadlineAt: null,
    })
  })

  it('공고가 없으면(404) BE 코드가 ApiError.code다 (Case 4)', async () => {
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

// phase 13: 계약 11번 GET /documents/{doc_id}/summary
describe('documentSummaryQuery', () => {
  it('요약 항목을 순서대로 받는다. page가 null이거나 빠지면 null이다 (Case 1)', async () => {
    const fetchMock = respondJson({
      items: [
        { label: '예산', values: ['350,000,000원 (VAT 포함)'], page: 12 },
        { label: '참가자격', values: [], page: null },
        { label: '요구조건', values: ['가로등 2,000개 원격 제어', '24시간 관제 화면 구축'] },
      ],
    })

    const items = await client().fetchQuery(documentSummaryQuery('a/b'))

    expect(calledPath(fetchMock)).toBe('/api/documents/a%2Fb/summary')
    expect(items).toEqual([
      { label: '예산', values: ['350,000,000원 (VAT 포함)'], page: 12 },
      { label: '참가자격', values: [], page: null },
      {
        label: '요구조건',
        values: ['가로등 2,000개 원격 제어', '24시간 관제 화면 구축'],
        page: null,
      },
    ])
  })

  it('요약이 아직 없으면(404 SUMMARY_NOT_FOUND) isSummaryMissing이다 (Case 2)', async () => {
    respondJson({ code: 'SUMMARY_NOT_FOUND', message: '아직 요약이 준비되지 않았습니다.' }, 404)

    const error = await client()
      .fetchQuery(documentSummaryQuery('R031'))
      .catch((e: unknown) => e)

    expect(error).toMatchObject({ status: 404, code: 'SUMMARY_NOT_FOUND' })
    expect(isSummaryMissing(error)).toBe(true)
  })

  it('공고가 없거나(NOT_FOUND) 다른 오류면 isSummaryMissing이 아니다 (Case 3)', () => {
    expect(isSummaryMissing(new ApiError(404, { code: 'NOT_FOUND', message: '없음' }))).toBe(false)
    expect(isSummaryMissing(new ApiError(500, { code: 'INTERNAL_ERROR', message: '오류' }))).toBe(
      false,
    )
    expect(isSummaryMissing(new Error('SUMMARY_NOT_FOUND'))).toBe(false)
    expect(isSummaryMissing(null)).toBe(false)
  })

  it('문서마다 키가 다르고, 받은 요약은 다시 받지 않는다', () => {
    const query = documentSummaryQuery('R023')

    expect(query.queryKey).toEqual(['documents', 'R023', 'summary'])
    expect(documentSummaryQuery('R031').queryKey).not.toEqual(query.queryKey)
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
