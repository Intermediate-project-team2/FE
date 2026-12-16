import { ApiError, apiUrl, readBody } from './client'
import { parseSseChunk, type SseEvent } from './parse-sse'

/**
 * POST로 보내고 SSE 응답을 읽는다. 이벤트가 도착할 때마다 `onEvent`를 부른다.
 * `EventSource`는 GET만 되어서 fetch로 본문을 직접 읽는다 (BE 계약 6번 `POST /conversations/{id}/messages`).
 * 스트림이 시작되기 전의 HTTP 실패(401·404·409·422·500)는 `ApiError`로 던진다.
 * 스트림 중 끊김은 fetch가 던지는 에러 그대로 올라간다.
 */
export async function postEventStream(
  path: string,
  body: unknown,
  onEvent: (event: SseEvent) => void,
  {
    signal,
    onOpen,
  }: {
    signal?: AbortSignal
    /** 응답이 성공해 스트림이 열렸을 때. 이벤트를 넘기기 전에 부른다 */
    onOpen?: () => void
  } = {},
) {
  const response = await fetch(apiUrl(path), {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })

  if (!response.ok) throw new ApiError(response.status, await readBody(response))
  onOpen?.()
  if (!response.body) return

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { done, value } = await reader.read()
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
    // 스트림이 끝났으면 빈 줄이 없는 마지막 이벤트도 꺼낸다.
    const { events, rest } = parseSseChunk(done ? `${buffer}\n\n` : buffer)
    events.forEach(onEvent)
    buffer = rest
    if (done) return
  }
}
