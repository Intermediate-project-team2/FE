import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import {
  conversationKeys,
  conversationListQuery,
  createConversation,
  messagesQuery,
  messagesRefetchInterval,
  streamQuery,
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

/** fetch에 넘어간 요청: 경로, 쿼리, 메서드, 본문 */
function requestOf(fetchMock: ReturnType<typeof stubFetch>) {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit]
  const parsed = new URL(url)
  return {
    path: parsed.pathname,
    search: parsed.search,
    method: init.method,
    body: init.body === undefined ? undefined : JSON.parse(String(init.body)),
  }
}

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

describe('conversationKeys', () => {
  it('목록·메시지·진행 상태 키는 모두 conversations 아래에 있다 (한 번에 무효화)', () => {
    expect(conversationKeys.all).toEqual(['conversations'])
    expect(conversationKeys.list()).toEqual(['conversations', 'list'])
    expect(conversationKeys.messages('c_7')).toEqual(['conversations', 'c_7', 'messages'])
    expect(conversationKeys.stream('c_7')).toEqual(['conversations', 'c_7', 'stream'])
  })
})

describe('conversationListQuery', () => {
  it('GET /api/conversations 응답을 화면용 목록으로 바꾼다 (계약 8번)', async () => {
    const fetchMock = stubFetch(200, {
      conversations: [
        {
          conversation_id: 'c_7',
          title: '예산 얼마야?',
          updated_at: '2026-12-19T10:13:00+09:00',
        },
      ],
    })

    await expect(newClient().fetchQuery(conversationListQuery())).resolves.toEqual([
      { conversationId: 'c_7', title: '예산 얼마야?', updatedAt: '2026-12-19T10:13:00+09:00' },
    ])
    expect(requestOf(fetchMock)).toMatchObject({ path: '/api/conversations', method: 'GET' })
    expect(conversationListQuery().queryKey).toEqual(conversationKeys.list())
  })
})

describe('messagesQuery', () => {
  it('첫 페이지는 GET /api/conversations/:id/messages?limit=20, id는 인코딩한다 (계약 9번)', async () => {
    const fetchMock = stubFetch(200, { messages: [], has_more: false, is_answering: true })

    await expect(newClient().fetchInfiniteQuery(messagesQuery('a/b'))).resolves.toEqual({
      pages: [{ messages: [], hasMore: false, isAnswering: true }],
      pageParams: [undefined],
    })
    expect(requestOf(fetchMock)).toMatchObject({
      path: '/api/conversations/a%2Fb/messages',
      search: '?limit=20',
      method: 'GET',
    })
    expect(messagesQuery('a/b').queryKey).toEqual(conversationKeys.messages('a/b'))
  })

  it('다음 페이지는 지금 가장 오래된 메시지 id를 before로 보내 더 오래된 것을 받는다 (계약 9번 Case 2)', async () => {
    const dto = (id: string) => ({
      message_id: id,
      role: 'user',
      type: null,
      content: id,
      citations: [],
      options: [],
      created_at: '2026-12-19T10:00:00+09:00',
    })
    const fetchMock = vi.fn(async (url: URL) => {
      const before = new URL(url).searchParams.get('before')
      const body =
        before === null
          ? { messages: [dto('m_103'), dto('m_104')], has_more: true, is_answering: false }
          : { messages: [dto('m_101'), dto('m_102')], has_more: false, is_answering: false }
      return new Response(JSON.stringify(body), {
        headers: { 'Content-Type': 'application/json' },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const data = await newClient().fetchInfiniteQuery({ ...messagesQuery('c_7'), pages: 3 })

    // has_more가 false면 다음 페이지가 없어 세 번째는 받지 않는다
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(new URL(fetchMock.mock.calls[1]![0]).search).toBe('?limit=20&before=m_103')
    expect(data.pageParams).toEqual([undefined, 'm_103'])
    expect(data.pages.map((page) => page.messages.map((m) => m.messageId))).toEqual([
      ['m_103', 'm_104'],
      ['m_101', 'm_102'],
    ])
  })

  it('404면 ApiError로 실패한다', async () => {
    stubFetch(404, { code: 'NOT_FOUND', message: '대화를 찾을 수 없습니다.' })

    await expect(newClient().fetchInfiniteQuery(messagesQuery('nope'))).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    })
  })
})

describe('createConversation', () => {
  it('POST /api/conversations를 본문 없이 보내고 conversationId를 준다 (계약 5번)', async () => {
    const fetchMock = stubFetch(201, { conversation_id: 'c_8' })

    await expect(createConversation()).resolves.toBe('c_8')
    expect(requestOf(fetchMock)).toEqual({
      path: '/api/conversations',
      search: '',
      method: 'POST',
      body: undefined,
    })
  })
})

describe('streamQuery', () => {
  it('보내는 쪽이 쓰기 전에는 idle이고, 서버에 묻지 않는다', async () => {
    const fetchMock = stubFetch(200, {})
    const client = newClient()

    await expect(client.fetchQuery(streamQuery('c_7'))).resolves.toEqual({ state: 'idle' })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(streamQuery('c_7').queryKey).toEqual(conversationKeys.stream('c_7'))
  })

  it('보내는 쪽이 캐시에 쓴 값을 그대로 읽는다', async () => {
    const client = newClient()
    const streaming = {
      state: 'streaming',
      question: 'q',
      status: null,
      step: null,
      startedAt: 0,
    } as const
    client.setQueryData(conversationKeys.stream('c_7'), streaming)

    await expect(client.fetchQuery(streamQuery('c_7'))).resolves.toEqual(streaming)
  })
})

describe('messagesRefetchInterval', () => {
  // 계약 v2 9번: is_answering이 true면 잠시 뒤 다시 조회 (답변 중 새로고침). 간격 2초는 FE가 정했다.
  const pages = (isAnswering: boolean) => ({
    pages: [
      { messages: [], hasMore: true, isAnswering },
      { messages: [], hasMore: false, isAnswering: false },
    ],
    pageParams: [undefined, 'm_1'],
  })

  it('최신 페이지가 답변 중이면 2초마다, 아니면 다시 받지 않는다', () => {
    expect(messagesRefetchInterval(pages(true))).toBe(2000)
    expect(messagesRefetchInterval(pages(false))).toBe(false)
  })

  it('아직 받지 않았으면 다시 받지 않는다', () => {
    expect(messagesRefetchInterval(undefined)).toBe(false)
  })
})
