import { describe, expect, it } from 'vitest'

import { toConversationSummary, toMessage, toMessagePage } from './map-dto'
import type { MessageDto } from './types'

// BE 계약 Draft v2(team2-rfp-insight PR #9, 00933cb) 6·8·9번의 예시를 그대로 옮겼다. 키는 snake_case.
const answerDto: MessageDto = {
  message_id: 'm_104',
  role: 'assistant',
  type: 'answer',
  content: '보안 요구사항은 다음과 같습니다.\n\n- 개인정보는 암호화해 저장해야 합니다. [1]',
  citations: [
    {
      number: 1,
      doc_id: 'R023',
      title: '스마트 가로등 통합관제',
      page: 31,
      quote: '개인정보는 안전한 알고리즘으로 암호화하여 저장하여야 한다.',
    },
  ],
  options: [],
  created_at: '2026-12-19T10:02:10+09:00',
}

describe('toMessage', () => {
  it('키를 camelCase로 바꾸고 값은 그대로 둔다', () => {
    expect(toMessage(answerDto)).toEqual({
      messageId: 'm_104',
      role: 'assistant',
      type: 'answer',
      content: answerDto.content,
      citations: [
        {
          number: 1,
          docId: 'R023',
          title: '스마트 가로등 통합관제',
          page: 31,
          quote: '개인정보는 안전한 알고리즘으로 암호화하여 저장하여야 한다.',
        },
      ],
      options: [],
      createdAt: '2026-12-19T10:02:10+09:00',
    })
  })

  it('null(사용자 메시지의 type, 출처의 page·quote)은 null 그대로', () => {
    const message = toMessage({
      ...answerDto,
      role: 'user',
      type: null,
      citations: [{ number: 1, doc_id: 'R031', title: 'x', page: null, quote: null }],
    })
    expect(message.type).toBeNull()
    expect(message.citations[0]).toMatchObject({ page: null, quote: null })
  })

  it('clarification의 선택지를 그대로 둔다', () => {
    const message = toMessage({
      ...answerDto,
      type: 'clarification',
      citations: [],
      options: ['R023: 스마트 가로등 통합관제', 'R031: 스마트 가로등 유지보수'],
    })
    expect(message.options).toEqual([
      'R023: 스마트 가로등 통합관제',
      'R031: 스마트 가로등 유지보수',
    ])
  })
})

describe('toMessagePage', () => {
  it('메시지들과 has_more, is_answering을 바꾼다', () => {
    expect(toMessagePage({ messages: [answerDto], has_more: true, is_answering: true })).toEqual({
      messages: [toMessage(answerDto)],
      hasMore: true,
      isAnswering: true,
    })
  })
})

describe('toConversationSummary', () => {
  it('대화 목록 한 줄', () => {
    expect(
      toConversationSummary({
        conversation_id: 'c_7',
        title: '스마트 가로등 사업 예산 얼마야?',
        updated_at: '2026-12-19T10:13:00+09:00',
      }),
    ).toEqual({
      conversationId: 'c_7',
      title: '스마트 가로등 사업 예산 얼마야?',
      updatedAt: '2026-12-19T10:13:00+09:00',
    })
  })
})
