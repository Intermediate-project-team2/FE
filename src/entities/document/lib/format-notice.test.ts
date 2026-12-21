import { describe, expect, it } from 'vitest'

import { formatBudget, formatDate, formatDeadline } from './format-notice'

// phase 13: 계약 10번 공고 기본 정보를 화면 글자로 바꾼다.
describe('formatBudget', () => {
  it('원 단위 정수에 쉼표와 "원"을 붙인다', () => {
    expect(formatBudget(350000000)).toBe('350,000,000원')
    expect(formatBudget(1200)).toBe('1,200원')
  })

  // phase 17: 계약 v6 `vat_included`
  it('VAT 포함 여부를 알면 꼬리를 붙이고, 모르면 붙이지 않는다', () => {
    expect(formatBudget(350000000, true)).toBe('350,000,000원 (VAT 포함)')
    expect(formatBudget(350000000, false)).toBe('350,000,000원 (VAT 별도)')
    expect(formatBudget(350000000, null)).toBe('350,000,000원')
  })
})

describe('formatDate', () => {
  it('YYYY-MM-DD를 "2026년 12월 1일"로 쓴다 (앞 0을 뺀다)', () => {
    expect(formatDate('2026-12-01')).toBe('2026년 12월 1일')
    expect(formatDate('2027-01-07')).toBe('2027년 1월 7일')
  })

  it('형식이 다르거나 없는 날이면 받은 글자 그대로다', () => {
    expect(formatDate('2026/12/01')).toBe('2026/12/01')
    expect(formatDate('2026-13-01')).toBe('2026-13-01')
    expect(formatDate('2026-02-30')).toBe('2026-02-30')
    expect(formatDate('곧')).toBe('곧')
  })
})

describe('formatDeadline', () => {
  it('KST 시각이면 날짜와 시·분을 쓴다 (Case 1)', () => {
    expect(formatDeadline('2027-01-05T17:00:00+09:00')).toBe('2027년 1월 5일 17:00')
    expect(formatDeadline('2027-01-05T09:05:00+09:00')).toBe('2027년 1월 5일 09:05')
  })

  it('날짜만 오면 날짜만 쓴다 (Case 2)', () => {
    expect(formatDeadline('2027-01-07')).toBe('2027년 1월 7일')
  })

  it('다른 오프셋이면 KST로 바꿔 쓴다. 브라우저 시간대와 상관없다', () => {
    expect(formatDeadline('2027-01-05T08:00:00Z')).toBe('2027년 1월 5일 17:00')
    expect(formatDeadline('2027-01-05T23:30:00Z')).toBe('2027년 1월 6일 08:30')
  })

  it('오프셋이 없으면 KST 시각으로 본다', () => {
    expect(formatDeadline('2027-01-05T17:00:00')).toBe('2027년 1월 5일 17:00')
  })

  it('형식이 다르면 받은 글자 그대로다', () => {
    expect(formatDeadline('2027-01-05 17:00')).toBe('2027-01-05 17:00')
    expect(formatDeadline('2027-01-05T25:00:00+09:00')).toBe('2027-01-05T25:00:00+09:00')
  })
})
