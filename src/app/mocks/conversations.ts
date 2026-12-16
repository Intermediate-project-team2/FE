// 목 대화 저장소. 새로고침해도 남도록 localStorage에 둔다 (docs/architecture.md 3장 "목 API").
// 저장 형식은 BE 계약 v2(team2-rfp-insight PR #9, docs/API.md)의 Dto 그대로다.
import type { MessageDto } from '@/entities/conversation'

const STORAGE_KEY = 'team2-mock-conversations'

type StoredConversation = { id: string; createdAt: string; messages: MessageDto[] }

/** 처음 켰을 때 사이드바가 비어 보이지 않게 넣는 견본 대화 (계약 9번 Case 1·2의 예시) */
const SEED: StoredConversation[] = [
  {
    id: 'c_seed_budget',
    createdAt: '2026-12-15T10:00:00+09:00',
    messages: [
      {
        message_id: 'm_seed_1',
        role: 'user',
        type: null,
        content: '스마트 가로등 사업 예산 얼마야?',
        citations: [],
        options: [],
        created_at: '2026-12-15T10:00:00+09:00',
      },
      {
        message_id: 'm_seed_2',
        role: 'assistant',
        type: 'answer',
        content: '예산은 3억 5천만 원입니다. [1]',
        citations: [
          { number: 1, doc_id: 'R023', title: '스마트 가로등 통합관제', page: 12, quote: null },
        ],
        options: [],
        created_at: '2026-12-15T10:00:05+09:00',
      },
    ],
  },
]

function load(): StoredConversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as StoredConversation[]
  } catch {
    // 저장소를 못 쓰면 견본만 보여 준다.
  }
  return SEED
}

function save(conversations: StoredConversation[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations))
  } catch {
    // 저장에 실패해도 이번 응답은 준다.
  }
}

const lastAt = (c: StoredConversation) => c.messages.at(-1)?.created_at ?? c.createdAt

/** 계약 8번 (v2 snake_case): message가 있는 대화만, 최근 활동 순 50개. 제목은 첫 질문의 앞 30자 */
export function listConversations() {
  return load()
    .filter((c) => c.messages.length > 0)
    .sort((a, b) => lastAt(b).localeCompare(lastAt(a)))
    .slice(0, 50)
    .map((c) => ({
      conversation_id: c.id,
      title: (c.messages.find((m) => m.role === 'user')?.content ?? '').slice(0, 30),
      updated_at: lastAt(c),
    }))
}

export function createConversation() {
  const conversation: StoredConversation = {
    id: `c_${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    messages: [],
  }
  save([conversation, ...load()])
  return conversation.id
}

export function findMessages(conversationId: string): MessageDto[] | undefined {
  return load().find((c) => c.id === conversationId)?.messages
}

/**
 * 계약 v2 재시도: 마지막 메시지가 답 없는 같은 질문이면 새로 저장하지 않고 그 질문을 준다.
 * 아니면 undefined.
 */
export function unansweredQuestion(
  conversationId: string,
  content: string,
): MessageDto | undefined {
  const last = findMessages(conversationId)?.at(-1)
  return last?.role === 'user' && last.content === content ? last : undefined
}

export function appendMessage(
  conversationId: string,
  message: Omit<MessageDto, 'message_id' | 'created_at'>,
): MessageDto {
  const saved: MessageDto = {
    ...message,
    message_id: `m_${crypto.randomUUID().slice(0, 8)}`,
    created_at: new Date().toISOString(),
  }
  save(
    load().map((c) => (c.id === conversationId ? { ...c, messages: [...c.messages, saved] } : c)),
  )
  return saved
}

/** 답하는 중인 대화. 같은 대화에 또 보내면 409이고, 9번의 is_answering이 true다 (계약 v2). 새로고침하면 풀린다 */
export const busyConversations = new Set<string>()
