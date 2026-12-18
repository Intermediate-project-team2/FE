import { describe, expect, it } from 'vitest'

import {
  isAnsweringNow,
  pagesToMessages,
  updateLatestPage,
  type MessagePages,
} from './message-pages'
import type { Message, MessagePage } from './types'

const message = (messageId: string): Message => ({
  messageId,
  role: 'user',
  type: null,
  content: messageId,
  citations: [],
  options: [],
  createdAt: '2026-12-19T10:00:00+09:00',
})

const page = (ids: string[], more: Partial<MessagePage> = {}): MessagePage => ({
  messages: ids.map(message),
  hasMore: false,
  isAnswering: false,
  ...more,
})

// 계약 9번: 첫 페이지가 최신이고 다음 페이지는 더 오래된 것. 페이지 안은 오래된 순.
const twoPages: MessagePages = {
  pages: [page(['m_103', 'm_104'], { hasMore: true, isAnswering: true }), page(['m_101', 'm_102'])],
  pageParams: [undefined, 'm_103'],
}

describe('pagesToMessages', () => {
  it('페이지들을 오래된 순 한 줄로 편다 (오래된 페이지가 앞)', () => {
    expect(pagesToMessages(twoPages).map((m) => m.messageId)).toEqual([
      'm_101',
      'm_102',
      'm_103',
      'm_104',
    ])
  })

  it('받은 페이지가 없으면 빈 목록이다', () => {
    expect(pagesToMessages({ pages: [], pageParams: [] })).toEqual([])
  })
})

describe('isAnsweringNow', () => {
  it('답변 중 여부는 최신 페이지(첫 페이지)의 값이다', () => {
    expect(isAnsweringNow(twoPages)).toBe(true)
    expect(
      isAnsweringNow({ pages: [page(['m_1']), page([], { isAnswering: true })], pageParams: [] }),
    ).toBe(false)
  })

  it('아직 받지 않았으면 답변 중이 아니다', () => {
    expect(isAnsweringNow(undefined)).toBe(false)
    expect(isAnsweringNow({ pages: [], pageParams: [] })).toBe(false)
  })
})

describe('updateLatestPage', () => {
  it('최신 페이지만 고치고, 오래된 페이지와 pageParams는 그대로 둔다', () => {
    const next = updateLatestPage(twoPages, (latest) => ({
      ...latest,
      messages: [...latest.messages, message('m_105')],
    }))
    expect(pagesToMessages(next).map((m) => m.messageId)).toEqual([
      'm_101',
      'm_102',
      'm_103',
      'm_104',
      'm_105',
    ])
    expect(next.pages[1]).toBe(twoPages.pages[1])
    expect(next.pageParams).toBe(twoPages.pageParams)
    // 원래 값은 바꾸지 않는다 (쿼리 캐시는 새 값으로만 바뀐다)
    expect(twoPages.pages[0]!.messages).toHaveLength(2)
  })

  it('캐시가 비어 있으면(새 대화) 빈 최신 페이지 하나에서 시작한다', () => {
    const next = updateLatestPage(undefined, (latest) => ({
      ...latest,
      messages: [message('m_1')],
    }))
    expect(next).toEqual({ pages: [page(['m_1'])], pageParams: [undefined] })
  })
})
