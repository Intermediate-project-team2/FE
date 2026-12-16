import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import {
  createConversation,
  conversationKeys,
  conversationListQuery,
  conversationQuery,
} from './conversation-queries'

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** fetch에 넘어간 요청: 경로, 메서드, 본문 */
function requestOf(fetchMock: ReturnType<typeof stubFetch>) {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit]
  return {
    path: new URL(url).pathname,
    method: init.method,
    body: init.body === undefined ? undefined : JSON.parse(String(init.body)),
  }
}

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

describe('conversationKeys', () => {
  it('목록과 대화 하나의 키는 모두 conversations 아래에 있다 (한 번에 무효화)', () => {
    expect(conversationKeys.all).toEqual(['conversations'])
    expect(conversationKeys.list()).toEqual(['conversations', 'list'])
    expect(conversationKeys.detail('t1')).toEqual(['conversations', 'detail', 't1'])
  })
})

describe('conversationListQuery', () => {
  it('GET /api/threads 응답을 그대로 준다', async () => {
    const body = {
      threads: [{ id: 't1', title: '기술 평가 배점', updated_at: '2026-12-16T00:00:00Z' }],
    }
    const fetchMock = stubFetch(200, body)

    await expect(newClient().fetchQuery(conversationListQuery())).resolves.toEqual(body)
    expect(requestOf(fetchMock)).toMatchObject({ path: '/api/threads', method: 'GET' })
    expect(conversationListQuery().queryKey).toEqual(conversationKeys.list())
  })
})

describe('conversationQuery', () => {
  it('GET /api/threads/:id, id는 경로에 맞게 인코딩한다', async () => {
    const body = { id: 'a/b', title: '질문', created_at: 'x', updated_at: 'x' }
    const fetchMock = stubFetch(200, body)

    await expect(newClient().fetchQuery(conversationQuery('a/b'))).resolves.toEqual(body)
    expect(requestOf(fetchMock)).toMatchObject({ path: '/api/threads/a%2Fb', method: 'GET' })
    expect(conversationQuery('a/b').queryKey).toEqual(conversationKeys.detail('a/b'))
  })

  it('404면 ApiError로 실패한다', async () => {
    stubFetch(404, { code: 'NOT_FOUND', message: '요청한 대상을 찾을 수 없습니다.' })

    await expect(newClient().fetchQuery(conversationQuery('nope'))).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    })
  })
})

describe('createConversation', () => {
  it('POST /api/threads에 질문을 보내고 새 대화의 id와 제목을 준다', async () => {
    const fetchMock = stubFetch(201, { id: 't2', title: '사업 예산은?' })

    await expect(createConversation('사업 예산은?')).resolves.toEqual({
      id: 't2',
      title: '사업 예산은?',
    })
    expect(requestOf(fetchMock)).toEqual({
      path: '/api/threads',
      method: 'POST',
      body: { question: '사업 예산은?' },
    })
  })
})
