import { describe, expect, it } from 'vitest'

import { OPENED_FROM_CONVERSATION, openedFromConversation } from './document-link'

// phase 13: 출처 패널의 "공고 요약 보기"가 기록에 남기는 표시. 공고 화면이 보고 "대화로 돌아가기"를 둔다.
describe('openedFromConversation', () => {
  it('출처 패널이 남긴 표시면 참이다', () => {
    expect(openedFromConversation(OPENED_FROM_CONVERSATION)).toBe(true)
  })

  it('주소로 바로 열었거나(null) 다른 기록 표시면 거짓이다', () => {
    expect(openedFromConversation(null)).toBe(false)
    expect(openedFromConversation(undefined)).toBe(false)
    expect(openedFromConversation({ sourcePanel: true })).toBe(false)
    expect(openedFromConversation('fromConversation')).toBe(false)
  })
})
