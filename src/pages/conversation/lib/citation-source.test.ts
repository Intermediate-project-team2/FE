import { describe, expect, it } from 'vitest'

import { citationDetail, clientFieldLabel } from './citation-source'

// BE #48 (계약 6번 citations[].field): 고객사 프로필에서 근거가 있는 곳
describe('clientFieldLabel', () => {
  it.each([
    ['clients', '고객사 정보'],
    ['qualifications', '고객사 자격'],
    ['projects', '고객사 실적'],
    ['staff', '고객사 인력'],
  ])('%s → %s', (field, label) => {
    expect(clientFieldLabel(field)).toBe(label)
  })

  it('모르는 값이나 null이면 "고객사"', () => {
    expect(clientFieldLabel('licenses')).toBe('고객사')
    expect(clientFieldLabel(null)).toBe('고객사')
  })
})

// 출처 목록 한 줄과 낭독 이름에서 제목 뒤에 붙는 말 (phase 21)
describe('citationDetail', () => {
  it('공고 출처는 쪽, page가 null이면 없음', () => {
    const notice = { kind: 'notice', number: 1, docId: 'R923', title: 't', quote: null } as const
    expect(citationDetail({ ...notice, page: 12 })).toBe('12쪽')
    expect(citationDetail({ ...notice, page: null })).toBeNull()
  })

  it('고객사 출처는 근거 종류', () => {
    expect(
      citationDetail({ kind: 'client', number: 1, title: '가람웨어', field: 'staff', quote: null }),
    ).toBe('고객사 인력')
  })
})
