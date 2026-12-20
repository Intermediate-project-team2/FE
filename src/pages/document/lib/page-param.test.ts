import { describe, expect, it } from 'vitest'

import { pageSearch, parsePage } from './page-param'

// phase 13: 공고 화면의 PDF 쪽은 주소의 ?page=N이다.
describe('parsePage', () => {
  it('양의 정수면 그 쪽이다', () => {
    expect(parsePage('1')).toBe(1)
    expect(parsePage('14')).toBe(14)
  })

  it('없거나 양의 정수가 아니면 null(첫 쪽)이다', () => {
    for (const value of [null, '', '0', '-1', '1.5', '012', ' 3', 'abc', '99999999999999999999']) {
      expect(parsePage(value)).toBeNull()
    }
  })
})

describe('pageSearch', () => {
  it('쪽을 담은 검색 문자열이다', () => {
    expect(pageSearch(12)).toBe('?page=12')
  })
})
