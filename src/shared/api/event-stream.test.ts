import { describe, expect, it, vi } from 'vitest'

import { ApiError } from './client'
import { postEventStream } from './event-stream'
import type { SseEvent } from './parse-sse'

/** 글자 조각들을 차례로 흘려보내는 SSE 응답 */
function sseResponse(chunks: string[]) {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
}

function stubFetch(response: Response) {
  const fetchMock = vi.fn(async () => response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function collect(path: string, body: unknown) {
  const events: SseEvent[] = []
  await postEventStream(path, body, (event) => events.push(event))
  return events
}

describe('postEventStream', () => {
  it('POST로 JSON 본문을 보내고 SSE를 받겠다고 알린다', async () => {
    const fetchMock = stubFetch(sseResponse([]))

    await collect('/conversations/c_1/messages', { content: '예산은?' })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit]
    expect(new URL(url).pathname).toBe('/api/conversations/c_1/messages')
    expect(init).toMatchObject({
      method: 'POST',
      credentials: 'include',
      body: '{"content":"예산은?"}',
    })
    expect(init.headers).toMatchObject({
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
    })
  })

  it('이벤트를 도착한 순서대로 넘긴다. 조각 경계에 걸친 이벤트도 하나로 읽는다', async () => {
    stubFetch(
      sseResponse([
        'event: status\ndata: {"message":"공고를 찾는 중입니다"}\n\nevent: sta',
        'tus\ndata: {"message":"답변을 작성하는 중입니다"}\n\n',
        'event: result\ndata: {"message_id":"m_2"}\n\n',
      ]),
    )

    await expect(collect('/x', {})).resolves.toEqual([
      { event: 'status', data: '{"message":"공고를 찾는 중입니다"}' },
      { event: 'status', data: '{"message":"답변을 작성하는 중입니다"}' },
      { event: 'result', data: '{"message_id":"m_2"}' },
    ])
  })

  it('모르는 이벤트도 넘긴다 (거르는 건 부르는 쪽)', async () => {
    stubFetch(sseResponse(['event: accepted\ndata: {}\n\n']))

    await expect(collect('/x', {})).resolves.toEqual([{ event: 'accepted', data: '{}' }])
  })

  it('마지막 이벤트 뒤에 빈 줄이 없어도 스트림이 끝나면 넘긴다', async () => {
    stubFetch(sseResponse(['event: result\ndata: {"a":1}']))

    await expect(collect('/x', {})).resolves.toEqual([{ event: 'result', data: '{"a":1}' }])
  })

  it('스트림 시작 전 실패(409 등)는 BE 형식이면 code를 가진 ApiError', async () => {
    stubFetch(
      new Response(JSON.stringify({ code: 'CONVERSATION_BUSY', message: '답변하는 중입니다.' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const error = await collect('/x', {}).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'CONVERSATION_BUSY' })
  })

  it('스트림이 열리면 이벤트를 넘기기 전에 onOpen을 부른다', async () => {
    stubFetch(sseResponse(['event: status\ndata: {}\n\n']))
    const calls: string[] = []

    await postEventStream('/x', {}, (event) => calls.push(event.event), {
      onOpen: () => calls.push('open'),
    })

    expect(calls).toEqual(['open', 'status'])
  })

  it('스트림 시작 전에 실패하면 onOpen을 부르지 않는다', async () => {
    stubFetch(new Response('{}', { status: 422, headers: { 'Content-Type': 'application/json' } }))
    const onOpen = vi.fn()

    await expect(postEventStream('/x', {}, () => {}, { onOpen })).rejects.toBeInstanceOf(ApiError)
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('본문이 없는 성공 응답은 이벤트 없이 끝난다', async () => {
    stubFetch(new Response(null, { status: 200 }))

    await expect(collect('/x', {})).resolves.toEqual([])
  })
})
