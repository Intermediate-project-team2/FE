import { describe, expect, it } from 'vitest'

import { conversationHref, conversationState } from './document-link'

// phase 13: 출처 패널의 "공고 요약 보기"가 기록(state)에 돌아갈 대화 주소를 남긴다.
// 공고 화면은 그 주소로 "대화로 돌아가기" 링크를 둔다(누르면 뒤로 가기, Ctrl·Cmd+클릭이면 새 탭에 그 대화).
describe('conversationHref', () => {
  it('출처 패널이 남긴 기록이면 그 대화 주소다', () => {
    const href = '/conversations/c_seed_budget?source=m_1%3A1'
    expect(conversationHref(conversationState(href))).toBe(href)
  })

  it('주소로 바로 열었거나(null) 다른 기록 표시면 null이다', () => {
    expect(conversationHref(null)).toBeNull()
    expect(conversationHref(undefined)).toBeNull()
    expect(conversationHref({ sourcePanel: true })).toBeNull()
    expect(conversationHref('/conversations/c1')).toBeNull()
    expect(conversationHref({ fromConversation: true })).toBeNull()
  })

  it('앱 안 경로가 아니면 null이다 (기록은 다른 탭·확장이 바꿀 수 있다)', () => {
    expect(conversationHref({ fromConversation: 'https://example.com/' })).toBeNull()
    expect(conversationHref({ fromConversation: '//example.com/' })).toBeNull()
    expect(conversationHref({ fromConversation: 'javascript:alert(1)' })).toBeNull()
  })
})
