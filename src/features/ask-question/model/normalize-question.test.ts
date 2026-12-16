import { describe, expect, it } from 'vitest'

import { normalizeQuestion } from './normalize-question'

describe('normalizeQuestion', () => {
  it('앞뒤 공백과 줄바꿈을 지운다', () => {
    expect(normalizeQuestion('  기술 평가 배점은?\n ')).toBe('기술 평가 배점은?')
  })

  it('가운데 줄바꿈은 남긴다', () => {
    expect(normalizeQuestion('첫 줄\n둘째 줄')).toBe('첫 줄\n둘째 줄')
  })

  it.each(['', '   ', '\n\t '])('빈 질문(%j)은 null', (raw) => {
    expect(normalizeQuestion(raw)).toBeNull()
  })

  it('길이를 제한하지 않는다. 상한은 BE가 정한다', () => {
    const long = '가'.repeat(100_000)
    expect(normalizeQuestion(` ${long}\n`)).toBe(long)
  })
})
