import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import {
  conversationKeys,
  isAnsweringNow,
  pagesToMessages,
  toMessage,
  updateLatestPage,
  type ConversationStream,
  type MessageDto,
  type MessagePage,
  type MessagePages,
} from '@/entities/conversation'
import { ApiError } from '@/shared/api'

import { sendMessage } from './send-message'

// BE 계약 Draft v2(team2-rfp-insight PR #9, 00933cb) 5·6번. 스트림은 테스트가 조각을 직접 흘려보낸다.

type Controller = ReadableStreamDefaultController<Uint8Array>

function controllableStream() {
  let controller!: Controller
  const body = new ReadableStream<Uint8Array>({ start: (c) => (controller = c) })
  const encoder = new TextEncoder()
  return {
    response: new Response(body, { headers: { 'Content-Type': 'text/event-stream' } }),
    send: (event: string, data: unknown) =>
      controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)),
    close: () => controller.close(),
  }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** POST /conversations와 POST …/messages에 답을 정해 둔다 */
function stubBackend({ create, message }: { create?: Response; message: Response }) {
  const fetchMock = vi.fn(async (url: URL) => {
    const path = new URL(url).pathname
    if (path === '/api/conversations') return create ?? json(201, { conversation_id: 'c_new' })
    return message
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const userDto = (id: string, content: string) => ({
  message_id: id,
  role: 'user',
  type: null,
  content,
  citations: [],
  options: [],
  created_at: '2026-12-19T10:00:00+09:00',
})

const answerDto = {
  message_id: 'm_a1',
  role: 'assistant',
  type: 'answer',
  content: '예산은 3억 5천만 원입니다. [1]',
  citations: [
    {
      number: 1,
      doc_id: 'R923',
      title: '스마트 가로등 통합관제',
      page: 12,
      quote: null,
      client_id: null,
      field: null,
    },
  ],
  options: [],
  created_at: '2026-12-19T10:00:05+09:00',
}

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const navigate = vi.fn()
  // 메시지 캐시는 페이지 묶음이다(최신 페이지가 처음, phase 10). 화면처럼 오래된 순 한 줄로 펴서 본다.
  const messages = (id: string) =>
    pagesToMessages(
      queryClient.getQueryData<MessagePages>(conversationKeys.messages(id)) ?? {
        pages: [],
        pageParams: [],
      },
    )
  const stream = (id: string) =>
    queryClient.getQueryData<ConversationStream>(conversationKeys.stream(id))
  /** 받아 둔 메시지 페이지들 (첫 페이지가 최신) */
  const seed = (id: string, ...pages: MessagePage[]) =>
    queryClient.setQueryData<MessagePages>(conversationKeys.messages(id), {
      pages,
      pageParams: pages.map((_, i) => (i === 0 ? undefined : `before-${i}`)),
    })
  return { queryClient, navigate, messages, stream, seed }
}

const pageOf = (...dtos: ReturnType<typeof userDto>[]): MessagePage => ({
  messages: dtos.map((dto) => toMessage(dto as MessageDto)),
  hasMore: false,
  isAnswering: false,
})

describe('sendMessage: 새 대화', () => {
  it('대화를 만들고, 스트림이 열린 뒤 그 대화 화면으로 이동하고, 대화 id를 준다', async () => {
    const { queryClient, navigate } = setup()
    const s = controllableStream()
    const fetchMock = stubBackend({ message: s.response })

    const sending = sendMessage('예산 얼마야?', { queryClient, navigate })
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/conversations/c_new'))
    s.send('result', answerDto)
    s.close()

    await expect(sending).resolves.toBe('c_new')
    const paths = fetchMock.mock.calls.map(([url]) => new URL(url).pathname)
    expect(paths).toEqual(['/api/conversations', '/api/conversations/c_new/messages'])
    const body = (fetchMock.mock.calls[1] as unknown as [URL, RequestInit])[1].body
    expect(JSON.parse(String(body))).toEqual({ content: '예산 얼마야?' })
  })
})

describe('sendMessage: 스트림', () => {
  it('질문을 먼저 붙이고, status마다 진행 문구와 step을 바꾼다', async () => {
    const { queryClient, navigate, messages, stream } = setup()
    const s = controllableStream()
    stubBackend({ message: s.response })

    const before = Date.now()
    const sending = sendMessage('보안 요구사항은?', {
      conversationId: 'c_1',
      queryClient,
      navigate,
    })
    await vi.waitFor(() =>
      expect(messages('c_1')).toMatchObject([{ role: 'user', content: '보안 요구사항은?' }]),
    )
    // startedAt: 보낸 시각. 진행 문구 뒤의 지난 초를 여기서부터 센다 (phase 22)
    expect(stream('c_1')).toEqual({
      state: 'streaming',
      question: '보안 요구사항은?',
      status: null,
      step: null,
      startedAt: expect.any(Number),
    })
    const { startedAt } = stream('c_1') as { startedAt: number }
    expect(startedAt).toBeGreaterThanOrEqual(before)
    expect(startedAt).toBeLessThanOrEqual(Date.now())

    s.send('status', { step: 'find', message: '공고를 찾는 중입니다' })
    await vi.waitFor(() =>
      expect(stream('c_1')).toMatchObject({ status: '공고를 찾는 중입니다', step: 'find' }),
    )

    s.send('status', { step: 'write', message: '답변을 작성하는 중입니다' })
    await vi.waitFor(() =>
      expect(stream('c_1')).toMatchObject({ status: '답변을 작성하는 중입니다', step: 'write' }),
    )

    s.send('result', answerDto)
    s.close()
    await sending
    expect(navigate).not.toHaveBeenCalled()
  })

  it('result가 오면 답을 붙이고 idle로 돌아가며, 목록과 메시지를 무효화한다', async () => {
    const { queryClient, navigate, messages, stream } = setup()
    queryClient.setQueryData(conversationKeys.list(), [])
    const s = controllableStream()
    stubBackend({ message: s.response })

    const sending = sendMessage('예산?', { conversationId: 'c_1', queryClient, navigate })
    s.send('result', answerDto)
    s.close()
    await sending

    expect(messages('c_1')).toMatchObject([
      { role: 'user', content: '예산?' },
      { messageId: 'm_a1', role: 'assistant', type: 'answer' },
    ])
    expect(stream('c_1')).toEqual({ state: 'idle' })
    expect(queryClient.getQueryState(conversationKeys.list())?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(conversationKeys.messages('c_1'))?.isInvalidated).toBe(true)
  })

  it('accepted가 오면 임시 질문을 저장된 메시지로 바꾸고, 메시지는 다시 받지 않는다', async () => {
    const { queryClient, navigate, messages } = setup()
    const s = controllableStream()
    stubBackend({ message: s.response })

    const sending = sendMessage('예산?', { conversationId: 'c_1', queryClient, navigate })
    s.send('accepted', userDto('m_u1', '예산?'))
    s.send('result', answerDto)
    s.close()
    await sending

    expect(messages('c_1').map((m) => m.messageId)).toEqual(['m_u1', 'm_a1'])
    expect(queryClient.getQueryState(conversationKeys.messages('c_1'))?.isInvalidated).toBe(false)
  })

  it('accepted의 메시지가 캐시에 이미 있으면(같은 질문 다시 보내기) 하나만 남긴다', async () => {
    const { queryClient, navigate, messages, seed } = setup()
    seed('c_1', pageOf(userDto('m_u1', '예산?')))
    const s = controllableStream()
    stubBackend({ message: s.response })

    const sending = sendMessage('예산?', { conversationId: 'c_1', queryClient, navigate })
    s.send('accepted', userDto('m_u1', '예산?'))
    s.send('result', answerDto)
    s.close()
    await sending

    expect(messages('c_1').map((m) => m.messageId)).toEqual(['m_u1', 'm_a1'])
  })

  it('result나 error로 끝나면 isAnswering을 false로 둔다 (보내는 도중 다시 받아 true가 들어와 있어도) (리뷰 06)', async () => {
    for (const [event, data] of [
      ['result', answerDto],
      ['error', { code: 'AGENT_FAILED', message: '답변을 만들지 못했습니다.' }],
    ] as const) {
      const { queryClient, navigate } = setup()
      const s = controllableStream()
      stubBackend({ message: s.response })

      const sending = sendMessage('예산?', { conversationId: 'c_1', queryClient, navigate })
      s.send('accepted', userDto('m_u1', '예산?'))
      // 보내는 도중 메시지를 다시 받았다: BE는 run이 도는 중이라 is_answering: true를 줬다
      queryClient.setQueryData<MessagePages>(conversationKeys.messages('c_1'), (data) =>
        updateLatestPage(data, (page) => ({ ...page, isAnswering: true })),
      )
      s.send(event, data)
      s.close()
      await sending

      expect(
        isAnsweringNow(queryClient.getQueryData<MessagePages>(conversationKeys.messages('c_1'))),
      ).toBe(false)
    }
  })

  it('이전 페이지를 받아 둔 대화면 질문과 답은 최신 페이지에 붙고, 이전 페이지는 그대로다 (phase 10)', async () => {
    const { queryClient, navigate, messages, seed } = setup()
    seed(
      'c_1',
      { ...pageOf(userDto('m_u3', '셋째'), userDto('m_u4', '넷째')), hasMore: true },
      pageOf(userDto('m_u1', '첫째'), userDto('m_u2', '둘째')),
    )
    const older = queryClient.getQueryData<MessagePages>(conversationKeys.messages('c_1'))!.pages[1]
    const s = controllableStream()
    stubBackend({ message: s.response })

    const sending = sendMessage('예산?', { conversationId: 'c_1', queryClient, navigate })
    s.send('accepted', userDto('m_u5', '예산?'))
    s.send('result', answerDto)
    s.close()
    await sending

    const data = queryClient.getQueryData<MessagePages>(conversationKeys.messages('c_1'))!
    expect(data.pages[0]!.messages.map((m) => m.messageId)).toEqual([
      'm_u3',
      'm_u4',
      'm_u5',
      'm_a1',
    ])
    expect(data.pages[0]!.hasMore).toBe(true)
    expect(data.pages[1]).toBe(older)
    expect(data.pageParams).toEqual([undefined, 'before-1'])
    expect(messages('c_1').map((m) => m.messageId)).toEqual([
      'm_u1',
      'm_u2',
      'm_u3',
      'm_u4',
      'm_u5',
      'm_a1',
    ])
  })

  it('모르는 이벤트는 무시한다', async () => {
    const { queryClient, navigate, stream } = setup()
    const s = controllableStream()
    stubBackend({ message: s.response })

    const sending = sendMessage('예산?', { conversationId: 'c_1', queryClient, navigate })
    s.send('something-new', { a: 1 })
    s.send('result', answerDto)
    s.close()

    await expect(sending).resolves.toBe('c_1')
    expect(stream('c_1')).toEqual({ state: 'idle' })
  })
})

describe('sendMessage: 실패', () => {
  it('error 이벤트(AGENT_FAILED)면 실패 상태에 BE 문구를 두고, 질문은 남긴다', async () => {
    const { queryClient, navigate, messages, stream } = setup()
    const s = controllableStream()
    stubBackend({ message: s.response })

    const sending = sendMessage('예산?', { conversationId: 'c_1', queryClient, navigate })
    s.send('error', {
      code: 'AGENT_FAILED',
      message: '답변을 만들지 못했습니다. 다시 시도해 주세요.',
    })
    s.close()
    await sending

    expect(stream('c_1')).toEqual({
      state: 'failed',
      question: '예산?',
      message: '답변을 만들지 못했습니다. 다시 시도해 주세요.',
    })
    expect(messages('c_1')).toMatchObject([{ role: 'user', content: '예산?' }])
  })

  it('result 없이 스트림이 끝나면(끊김) 실패로 두지 않고 idle로 돌리고 메시지를 다시 받는다 (계약 v2: run은 끝까지 돈다)', async () => {
    const { queryClient, navigate, stream } = setup()
    const s = controllableStream()
    stubBackend({ message: s.response })

    const sending = sendMessage('예산?', { conversationId: 'c_1', queryClient, navigate })
    s.send('accepted', userDto('m_u1', '예산?'))
    s.send('status', { step: 'find', message: '공고를 찾는 중입니다' })
    s.close()
    await sending

    expect(stream('c_1')).toEqual({ state: 'idle' })
    expect(queryClient.getQueryState(conversationKeys.messages('c_1'))?.isInvalidated).toBe(true)
  })

  it('스트림 전에 거절되면(409) 질문을 되돌리고 ApiError를 던진다. 이동하지 않는다', async () => {
    const { queryClient, navigate, messages, stream } = setup()
    stubBackend({
      message: json(409, { code: 'CONVERSATION_BUSY', message: '앞 질문에 답변하는 중입니다.' }),
    })

    const error = await sendMessage('예산?', { queryClient, navigate }).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'CONVERSATION_BUSY' })
    expect(messages('c_new')).toEqual([])
    expect(stream('c_new')).toEqual({ state: 'idle' })
    expect(navigate).not.toHaveBeenCalled()
  })

  // phase 14: 다른 탭이 보낸 질문에 답하는 중이다. 다시 받아야 그 질문과 is_answering(답변 중)이 보인다.
  it('대화에 보내다 스트림 전에 409면 질문을 되돌리고, 그 대화의 메시지를 다시 받게 무효로 한 뒤 던진다', async () => {
    const { queryClient, navigate, messages, stream, seed } = setup()
    seed('c_1', pageOf(userDto('m_1', '첫 질문')))
    stubBackend({
      message: json(409, { code: 'CONVERSATION_BUSY', message: '앞 질문에 답변하는 중입니다.' }),
    })

    const error = await sendMessage('끼어드는 질문', {
      conversationId: 'c_1',
      queryClient,
      navigate,
    }).catch((e: unknown) => e)

    expect(error).toMatchObject({ status: 409, code: 'CONVERSATION_BUSY' })
    expect(messages('c_1').map((m) => m.content)).toEqual(['첫 질문'])
    expect(stream('c_1')).toEqual({ state: 'idle' })
    expect(queryClient.getQueryState(conversationKeys.messages('c_1'))?.isInvalidated).toBe(true)
  })

  it('대화에 보내다 스트림 전에 422면 메시지를 다시 받지 않는다 (다시 받아도 같다)', async () => {
    const { queryClient, navigate, seed } = setup()
    seed('c_1', pageOf(userDto('m_1', '첫 질문')))
    stubBackend({
      message: json(422, {
        code: 'INVALID_INPUT',
        message: '질문은 4,000자까지 보낼 수 있습니다.',
      }),
    })

    const error = await sendMessage('긴 질문', {
      conversationId: 'c_1',
      queryClient,
      navigate,
    }).catch((e: unknown) => e)

    expect(error).toMatchObject({ status: 422 })
    expect(queryClient.getQueryState(conversationKeys.messages('c_1'))?.isInvalidated).toBe(false)
  })

  it('대화 만들기가 실패하면 메시지를 보내지 않고 던진다', async () => {
    const { queryClient, navigate } = setup()
    const fetchMock = stubBackend({
      create: json(500, { code: 'INTERNAL_ERROR', message: '서버 문제' }),
      message: json(201, {}),
    })

    await expect(sendMessage('예산?', { queryClient, navigate })).rejects.toBeInstanceOf(ApiError)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('sendMessage: 다시 묻기 (계약 v2 재시도)', () => {
  it('retry면 임시 질문을 붙이지 않고, 기존 질문 뒤에 답을 붙인다', async () => {
    const { queryClient, navigate, messages, stream, seed } = setup()
    seed('c_1', pageOf(userDto('m_u1', '평가 배점표 보여줘')))
    const s = controllableStream()
    stubBackend({ message: s.response })

    const sending = sendMessage('평가 배점표 보여줘', {
      conversationId: 'c_1',
      queryClient,
      navigate,
      retry: true,
    })
    await vi.waitFor(() => expect(stream('c_1')).toMatchObject({ state: 'streaming' }))
    expect(messages('c_1').map((m) => m.messageId)).toEqual(['m_u1'])

    s.send('accepted', userDto('m_u1', '평가 배점표 보여줘'))
    s.send('result', answerDto)
    s.close()
    await sending

    expect(messages('c_1').map((m) => m.messageId)).toEqual(['m_u1', 'm_a1'])
  })

  // 리뷰 14: 다시 묻기도 다른 탭의 답변 중이면 409다. 기존 질문은 그대로 두고 다시 받는다.
  it('retry가 스트림 전에 409면 기존 질문을 그대로 두고 메시지를 다시 받게 무효로 한다', async () => {
    const { queryClient, navigate, messages, seed } = setup()
    seed('c_1', pageOf(userDto('m_u1', '평가 배점표 보여줘')))
    stubBackend({
      message: json(409, { code: 'CONVERSATION_BUSY', message: '앞 질문에 답변하는 중입니다.' }),
    })

    const error = await sendMessage('평가 배점표 보여줘', {
      conversationId: 'c_1',
      queryClient,
      navigate,
      retry: true,
    }).catch((e: unknown) => e)

    expect(error).toMatchObject({ status: 409 })
    expect(messages('c_1').map((m) => m.messageId)).toEqual(['m_u1'])
    expect(queryClient.getQueryState(conversationKeys.messages('c_1'))?.isInvalidated).toBe(true)
  })
})
