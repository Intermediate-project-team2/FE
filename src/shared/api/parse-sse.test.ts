import { describe, expect, it } from 'vitest'

import { parseSseChunk } from './parse-sse'

describe('parseSseChunk', () => {
  it('빈 줄로 이벤트를 나누고, event와 data를 읽는다', () => {
    const { events, rest } = parseSseChunk(
      'event: status\ndata: {"message":"공고를 찾는 중입니다"}\n\nevent: result\ndata: {"a":1}\n\n',
    )
    expect(events).toEqual([
      { event: 'status', data: '{"message":"공고를 찾는 중입니다"}' },
      { event: 'result', data: '{"a":1}' },
    ])
    expect(rest).toBe('')
  })

  it('event가 없으면 message', () => {
    expect(parseSseChunk('data: hi\n\n').events).toEqual([{ event: 'message', data: 'hi' }])
  })

  it('data 줄이 여럿이면 줄바꿈으로 잇는다', () => {
    expect(parseSseChunk('event: result\ndata: {\ndata: "a": 1\ndata: }\n\n').events).toEqual([
      { event: 'result', data: '{\n"a": 1\n}' },
    ])
  })

  it('\\r\\n 줄바꿈도 읽는다', () => {
    expect(parseSseChunk('event: status\r\ndata: x\r\n\r\n').events).toEqual([
      { event: 'status', data: 'x' },
    ])
  })

  it(':로 시작하는 줄(heartbeat 등 주석)은 무시한다', () => {
    expect(parseSseChunk(': ping\n\nevent: status\n: 주석\ndata: x\n\n').events).toEqual([
      { event: 'status', data: 'x' },
    ])
  })

  it('끝나지 않은 이벤트는 rest로 돌려주고, 다음 조각과 이어 붙이면 읽힌다', () => {
    const first = parseSseChunk('event: status\ndata: a\n\nevent: res')
    expect(first.events).toEqual([{ event: 'status', data: 'a' }])
    expect(first.rest).toBe('event: res')

    const second = parseSseChunk(`${first.rest}ult\ndata: b\n\n`)
    expect(second.events).toEqual([{ event: 'result', data: 'b' }])
    expect(second.rest).toBe('')
  })

  it('콜론 뒤 공백은 하나만 지운다. data가 없는 이벤트는 넘기지 않는다', () => {
    expect(parseSseChunk('data:  두 칸\n\nevent: status\n\n').events).toEqual([
      { event: 'message', data: ' 두 칸' },
    ])
  })
})
