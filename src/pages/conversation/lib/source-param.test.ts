import { describe, expect, it } from 'vitest'

import {
  OPENED_BY_SOURCE_LINK,
  openedBySourceLink,
  parseSource,
  parseSourceView,
  sourceSearch,
} from './source-param'

// phase 08: 패널에 열린 출처는 주소의 ?source={message_id}:{n} 이다.
describe('sourceSearch', () => {
  it('답 id와 출처 번호로 ?source= 검색 문자열을 만든다', () => {
    const search = sourceSearch('m_2', 1)

    expect(search.startsWith('?')).toBe(true)
    expect(new URLSearchParams(search).get('source')).toBe('m_2:1')
  })

  // phase 15: 패널의 보기. 근거(지금 뜻 그대로)·요약·원문 N쪽
  it('보기를 주면 요약은 view=summary, 원문 N쪽은 page=N을 붙이고, 근거는 붙이지 않는다', () => {
    const params = (search: string) => Object.fromEntries(new URLSearchParams(search))

    expect(params(sourceSearch('m_2', 1, { kind: 'citation' }))).toEqual({ source: 'm_2:1' })
    expect(params(sourceSearch('m_2', 1, { kind: 'summary' }))).toEqual({
      source: 'm_2:1',
      view: 'summary',
    })
    expect(params(sourceSearch('m_2', 1, { kind: 'page', page: 14 }))).toEqual({
      source: 'm_2:1',
      page: '14',
    })
  })
})

// phase 15: 주소에서 패널의 보기를 읽는다
describe('parseSourceView', () => {
  const view = (search: string) => parseSourceView(new URLSearchParams(search))

  it('sourceSearch로 만든 보기를 되읽는다', () => {
    for (const made of [
      { kind: 'citation' },
      { kind: 'summary' },
      { kind: 'page', page: 14 },
    ] as const) {
      expect(view(sourceSearch('m_2', 1, made))).toEqual(made)
    }
  })

  it('보기가 없으면 근거다 (phase 08 주소 그대로)', () => {
    expect(view('?source=m_2%3A1')).toEqual({ kind: 'citation' })
  })

  it('view=summary와 page가 둘 다 있으면 요약이다', () => {
    expect(view('?source=m_2%3A1&view=summary&page=3')).toEqual({ kind: 'summary' })
  })

  it.each(['0', '01', '-1', '1.5', 'x', ''])('page=%j는 쪽이 아니라 근거다', (page) => {
    expect(view(`?source=m_2%3A1&page=${page}`)).toEqual({ kind: 'citation' })
  })

  it('모르는 view 값은 무시한다', () => {
    expect(view('?source=m_2%3A1&view=other')).toEqual({ kind: 'citation' })
    expect(view('?source=m_2%3A1&view=other&page=5')).toEqual({ kind: 'page', page: 5 })
  })
})

describe('parseSource', () => {
  it('sourceSearch로 만든 값을 되읽는다', () => {
    const value = new URLSearchParams(sourceSearch('m_2', 12)).get('source')

    expect(parseSource(value)).toEqual({ messageId: 'm_2', number: 12 })
  })

  it('id에 :가 있어도 마지막 : 뒤를 번호로 본다', () => {
    expect(parseSource('msg:a:3')).toEqual({ messageId: 'msg:a', number: 3 })
  })

  it.each([null, '', 'm_1', 'm_1:', ':1', 'm_1:0', 'm_1:01', 'm_1:x', 'm_1:1.5'])(
    '잘못된 값 %j는 null',
    (value) => {
      expect(parseSource(value)).toBeNull()
    },
  )
})

describe('openedBySourceLink', () => {
  it('출처 링크가 남긴 기록 표시만 참이다', () => {
    expect(openedBySourceLink(OPENED_BY_SOURCE_LINK)).toBe(true)
    expect(openedBySourceLink(null)).toBe(false)
    expect(openedBySourceLink(undefined)).toBe(false)
    expect(openedBySourceLink({ other: true })).toBe(false)
  })
})
