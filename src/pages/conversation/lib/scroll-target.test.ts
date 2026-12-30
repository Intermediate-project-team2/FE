import { describe, expect, it } from 'vitest'

import type { ConversationStream, Message } from '@/entities/conversation'

import { messageElementId, scrollTarget } from './scroll-target'

const message = (messageId: string, role: Message['role']): Message => ({
  messageId,
  role,
  type: role === 'user' ? null : 'answer',
  content: messageId,
  citations: [],
  options: [],
  createdAt: '2026-12-19T10:00:00+09:00',
})

const idle: ConversationStream = { state: 'idle' }
const streaming = (question: string): ConversationStream => ({
  state: 'streaming',
  question,
  status: null,
  step: null,
  startedAt: 0,
})

// 대화 화면이 어디로 스크롤할지 (phase 10). key가 바뀔 때만 옮기므로, 같은 상황이면 key가 같아야 한다.
describe('scrollTarget', () => {
  it('보내는 중이면 맨 아래로 간다. 임시 질문이 저장된 질문으로 바뀌거나 진행 문구가 바뀌어도 key는 같다', () => {
    const sending = scrollTarget(streaming('예산?'), message('temp-1', 'user'))
    expect(sending).toEqual({ key: 'sending:예산?', to: 'end' })
    expect(scrollTarget(streaming('예산?'), message('m_u1', 'user'))).toEqual(sending)
    expect(
      scrollTarget(
        {
          state: 'streaming',
          question: '예산?',
          status: '공고를 찾는 중',
          step: 'find',
          startedAt: 0,
        },
        message('m_u1', 'user'),
      ),
    ).toEqual(sending)
  })

  it('보내는 중이면 마지막이 지난 답이어도(다시 묻기) 맨 아래로 간다', () => {
    expect(scrollTarget(streaming('예산?'), message('m_a0', 'assistant'))).toEqual({
      key: 'sending:예산?',
      to: 'end',
    })
  })

  it('보내다 실패하면 실패 문구가 보이게 맨 아래로 간다', () => {
    expect(
      scrollTarget(
        { state: 'failed', question: '예산?', message: '답변을 만들지 못했습니다.' },
        message('m_u1', 'user'),
      ),
    ).toEqual({ key: 'failed:예산?', to: 'end' })
  })

  it('마지막이 답이면 그 답의 첫 줄로 간다. 답마다 key가 다르다', () => {
    expect(scrollTarget(idle, message('m_a1', 'assistant'))).toEqual({
      key: 'answer:m_a1',
      to: 'element',
      elementId: messageElementId('m_a1'),
    })
    expect(scrollTarget(idle, message('m_a2', 'assistant')).key).not.toBe('answer:m_a1')
  })

  it('답을 기다리는 질문(답변 중 새로고침)이나 빈 대화면 옮기지 않는다', () => {
    expect(scrollTarget(idle, message('m_u1', 'user'))).toEqual({
      key: 'question:m_u1',
      to: 'stay',
    })
    expect(scrollTarget(idle, undefined)).toEqual({ key: 'empty', to: 'stay' })
  })
})

describe('messageElementId', () => {
  it('메시지 블록의 id다. 메시지 id가 달라도 겹치지 않는다', () => {
    expect(messageElementId('m_a1')).toBe('message-m_a1')
    expect(messageElementId('m_a1')).not.toBe(messageElementId('m_a2'))
  })
})
