import { describe, expect, it } from 'vitest'

import {
  OPENED_BY_SOURCE_LINK,
  openedBySourceLink,
  parseSource,
  sourceSearch,
} from './source-param'

// phase 08: 패널에 열린 출처는 주소의 ?source={message_id}:{n} 이다.
describe('sourceSearch', () => {
  it('답 id와 출처 번호로 ?source= 검색 문자열을 만든다', () => {
    const search = sourceSearch('m_2', 1)

    expect(search.startsWith('?')).toBe(true)
    expect(new URLSearchParams(search).get('source')).toBe('m_2:1')
  })

  // phase 23: 패널의 보기(요약·쪽, phase 15)를 없앴다. 출처 주소는 늘 근거이고 source 하나뿐이다
  it('검색 문자열에는 source만 있다', () => {
    expect(Object.fromEntries(new URLSearchParams(sourceSearch('m_2', 1)))).toEqual({
      source: 'm_2:1',
    })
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
