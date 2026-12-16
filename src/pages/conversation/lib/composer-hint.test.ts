import { describe, expect, it } from 'vitest'

import type { Message } from '@/entities/conversation'

import { composerHint } from './composer-hint'

function assistant(overrides: Partial<Message>): Message {
  return {
    messageId: 'm_1',
    role: 'assistant',
    type: 'answer',
    content: '답',
    citations: [],
    options: [],
    createdAt: '2026-12-16T10:00:00+09:00',
    ...overrides,
  }
}

// 계약 v2: 마지막 메시지가 clarification이면 무엇을 입력하든 그 답으로 처리된다(resume). 안내 문구로 알린다.
describe('composerHint', () => {
  it('마지막이 선택지 있는 clarification이면 고르거나 입력하라고 한다', () => {
    const last = assistant({ type: 'clarification', options: ['R023: 가', 'R031: 나'] })

    expect(composerHint(last)).toBe('답을 입력하거나 위에서 고르세요')
  })

  it('마지막이 선택지 없는 clarification이면 답을 입력하라고 한다', () => {
    expect(composerHint(assistant({ type: 'clarification', options: [] }))).toBe('답을 입력하세요')
  })

  it('보통 답·abstain·사용자 질문·메시지 없음은 기본 문구', () => {
    expect(composerHint(assistant({ type: 'answer' }))).toBe('이어서 질문하세요')
    expect(composerHint(assistant({ type: 'abstain' }))).toBe('이어서 질문하세요')
    expect(composerHint(assistant({ role: 'user', type: null }))).toBe('이어서 질문하세요')
    expect(composerHint(undefined)).toBe('이어서 질문하세요')
  })
})
