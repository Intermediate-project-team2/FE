/** SSE 이벤트 하나. `data`는 받은 글자 그대로다 (JSON 파싱은 부르는 쪽) */
export type SseEvent = { event: string; data: string }

/**
 * 받은 글자 조각에서 끝난 SSE 이벤트를 꺼낸다 (https://html.spec.whatwg.org/multipage/server-sent-events.html).
 * 아직 끝나지 않은 이벤트는 `rest`로 돌려준다. 다음 조각 앞에 붙여 다시 부른다.
 * - 이벤트는 빈 줄로 나뉜다. `\r\n`·`\r`도 줄바꿈이다.
 * - `:`로 시작하는 줄은 주석이다 (heartbeat `: ping`).
 * - `data` 줄이 여럿이면 줄바꿈으로 잇는다. `data`가 없는 이벤트는 넘기지 않는다.
 */
export function parseSseChunk(buffer: string): { events: SseEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n?/g, '\n')
  const blocks = normalized.split('\n\n')
  const rest = blocks.pop() ?? ''
  const events: SseEvent[] = []

  for (const block of blocks) {
    let event = 'message'
    const data: string[] = []
    for (const line of block.split('\n')) {
      if (line === '' || line.startsWith(':')) continue
      const colon = line.indexOf(':')
      const field = colon === -1 ? line : line.slice(0, colon)
      let value = colon === -1 ? '' : line.slice(colon + 1)
      if (value.startsWith(' ')) value = value.slice(1)
      if (field === 'event') event = value
      else if (field === 'data') data.push(value)
    }
    if (data.length > 0) events.push({ event, data: data.join('\n') })
  }

  return { events, rest }
}
