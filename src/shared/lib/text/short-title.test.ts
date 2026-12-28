import { describe, expect, it } from 'vitest'

import { shortTitle } from './short-title'

// 긴 질문의 브라우저 탭 제목 (phase 05 리뷰 발견 사항 1 → phase 04). 사이드바 대화 제목도 같이 쓴다 (phase 20).
describe('shortTitle', () => {
  it('30자 이하면 그대로', () => {
    expect(shortTitle('스마트 가로등 사업 예산 얼마야?')).toBe('스마트 가로등 사업 예산 얼마야?')
    expect(shortTitle('가'.repeat(30))).toBe('가'.repeat(30))
  })

  it('넘으면 앞 30자 뒤에 …', () => {
    expect(shortTitle('가'.repeat(31))).toBe(`${'가'.repeat(30)}…`)
  })

  it('자른 끝이 공백이면 공백 없이 … 를 붙인다 (리뷰 20)', () => {
    // 30번째 글자가 공백인 질문
    expect(shortTitle(`${'가'.repeat(29)} 나다`)).toBe(`${'가'.repeat(29)}…`)
  })

  it('줄바꿈과 연속 공백은 공백 하나로, 앞뒤 공백은 지운다', () => {
    expect(shortTitle('  첫 줄\n\n둘째   줄  ')).toBe('첫 줄 둘째 줄')
  })

  it('길이를 정할 수 있다', () => {
    expect(shortTitle('abcdef', 3)).toBe('abc…')
  })
})
