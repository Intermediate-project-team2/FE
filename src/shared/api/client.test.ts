import { describe, expect, it, vi } from 'vitest'

import { ApiError, apiClient } from './client'

function stubFetch(status: number, body: unknown, contentType = 'application/json') {
  const fetchMock = vi.fn(
    async () =>
      new Response(typeof body === 'string' ? body : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': contentType },
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const urlOf = (fetchMock: ReturnType<typeof stubFetch>) =>
  new URL((fetchMock.mock.calls[0] as unknown as [URL])[0])

describe('apiClient', () => {
  it('기본 주소 /api 아래로 보내고, 쿼리에서 undefined는 뺀다', async () => {
    const fetchMock = stubFetch(200, { ok: true })

    await apiClient.get('/conversations/c%2F1/messages', {
      query: { limit: 20, before: undefined },
    })

    const url = urlOf(fetchMock)
    expect(url.origin).toBe(window.location.origin)
    expect(url.pathname).toBe('/api/conversations/c%2F1/messages')
    expect(url.search).toBe('?limit=20')
  })

  it('쿠키를 보내고, 본문이 있으면 JSON으로 보낸다', async () => {
    const fetchMock = stubFetch(201, { conversation_id: 'c_1' })

    await expect(apiClient.post('/conversations', { a: 1 })).resolves.toEqual({
      conversation_id: 'c_1',
    })
    const init = (fetchMock.mock.calls[0] as unknown as [URL, RequestInit])[1]
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', body: '{"a":1}' })
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' })
  })

  it('204(본문 없음)는 JSON이라고 적혀 있어도 undefined다 (계약 3번 로그아웃, phase 11)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(null, { status: 204, headers: { 'Content-Type': 'application/json' } }),
      ),
    )

    await expect(apiClient.post('/auth/logout')).resolves.toBeUndefined()
  })

  it('BE 형식의 실패는 code와 message를 가진 ApiError', async () => {
    stubFetch(409, { code: 'CONVERSATION_BUSY', message: '앞 질문에 답변하는 중입니다.' })

    const error = await apiClient.get('/x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 409,
      code: 'CONVERSATION_BUSY',
      message: '앞 질문에 답변하는 중입니다.',
    })
  })

  it('BE 형식이 아닌 실패는 code가 없다', async () => {
    stubFetch(502, 'Bad Gateway', 'text/plain')

    await expect(apiClient.get('/x')).rejects.toMatchObject({ status: 502, code: undefined })
  })
})

// phase 08: 계약 7번 공고 PDF. 패널이 blob: 주소로 보인다.
describe('apiClient.getBlob', () => {
  it('성공이면 본문을 Blob으로 준다 (쿠키를 보낸다)', async () => {
    const fetchMock = stubFetch(200, '%PDF-1.4', 'application/pdf')

    const blob = await apiClient.getBlob('/documents/R923/raw')

    expect(blob.type).toBe('application/pdf')
    await expect(blob.text()).resolves.toBe('%PDF-1.4')
    expect(urlOf(fetchMock).pathname).toBe('/api/documents/R923/raw')
    const init = (fetchMock.mock.calls[0] as unknown as [URL, RequestInit])[1]
    expect(init).toMatchObject({ method: 'GET', credentials: 'include' })
  })

  // phase 22: BE raw 응답에 Cache-Control이 없어 브라우저가 옛 PDF(예전 BE의 견본)를 다시 묻지 않고 썼다
  it('캐시가 있어도 BE에 바뀌었는지 묻는다 (no-cache)', async () => {
    const fetchMock = stubFetch(200, '%PDF-1.4', 'application/pdf')

    await apiClient.getBlob('/documents/R923/raw')

    const init = (fetchMock.mock.calls[0] as unknown as [URL, RequestInit])[1]
    expect(init.cache).toBe('no-cache')
  })

  it('실패면 BE 문구를 담은 ApiError', async () => {
    stubFetch(404, { code: 'NOT_FOUND', message: '문서를 찾을 수 없습니다.' })

    await expect(apiClient.getBlob('/documents/X/raw')).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
      code: 'NOT_FOUND',
      message: '문서를 찾을 수 없습니다.',
    })
  })
})
