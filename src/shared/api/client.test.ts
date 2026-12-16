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
    const fetchMock = stubFetch(201, { 'conversation-id': 'c_1' })

    await expect(apiClient.post('/conversations', { a: 1 })).resolves.toEqual({
      'conversation-id': 'c_1',
    })
    const init = (fetchMock.mock.calls[0] as unknown as [URL, RequestInit])[1]
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', body: '{"a":1}' })
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' })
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
