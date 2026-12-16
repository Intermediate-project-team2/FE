import { describe, expect, it } from 'vitest'

import { MAX_QUESTION_LENGTH, normalizeQuestion } from './normalize-question'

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

  it('최대 길이까지는 받고, 넘으면 null', () => {
    expect(MAX_QUESTION_LENGTH).toBe(1000)
    expect(normalizeQuestion('가'.repeat(MAX_QUESTION_LENGTH))).toHaveLength(MAX_QUESTION_LENGTH)
    expect(normalizeQuestion('가'.repeat(MAX_QUESTION_LENGTH + 1))).toBeNull()
  })

  it('길이는 공백을 지운 뒤로 잰다', () => {
    expect(normalizeQuestion(` ${'가'.repeat(MAX_QUESTION_LENGTH)} `)).toHaveLength(
      MAX_QUESTION_LENGTH,
    )
  })
})
