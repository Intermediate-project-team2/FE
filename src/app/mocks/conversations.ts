// 목 대화 저장소. 새로고침해도 남도록 localStorage에 둔다 (docs/architecture.md 3장 "목 API").
// 저장 형식은 BE 계약 v2(team2-rfp-insight PR #9, docs/API.md)의 Dto 그대로다.
import type { MessageDto } from '@/entities/conversation'

const STORAGE_KEY = 'team2-mock-conversations'

type StoredConversation = { id: string; createdAt: string; messages: MessageDto[] }

/** 긴 견본 대화에서 돌려 쓰는 질문과 답 (공고 R923) */
const LONG_TOPICS = [
  ['사업 기간은 얼마야?', '사업 기간은 계약일부터 12개월입니다.', 8],
  ['입찰 참가 자격 알려줘', '소프트웨어사업자로 신고된 업체만 참가할 수 있습니다.', 15],
  ['하자 보수 기간은?', '하자 보수 기간은 검수 완료일부터 1년입니다.', 27],
  ['제안서 분량 제한 있어?', '제안서는 표지·목차를 빼고 100쪽 이내로 작성해야 합니다.', 19],
  ['평가 배점은 어떻게 돼?', '기술 평가 90점, 가격 평가 10점입니다.', 22],
] as const

/** 질문·답 25쌍(50개). 계약 9번 limit 20이면 세 페이지라 "이전 메시지 더 보기"를 볼 수 있다 (phase 10) */
function longSeedMessages(): MessageDto[] {
  return Array.from({ length: 25 }, (_, index) => {
    const [question, answer, page] = LONG_TOPICS[index % LONG_TOPICS.length]!
    const n = index + 1
    const at = `2026-12-14T09:${String(n).padStart(2, '0')}:00+09:00`
    return [
      {
        message_id: `m_long_q${n}`,
        role: 'user',
        type: null,
        content: `${n}. ${question}`,
        citations: [],
        options: [],
        created_at: at,
      },
      {
        message_id: `m_long_a${n}`,
        role: 'assistant',
        type: 'answer',
        content: `${answer} [1]`,
        citations: [
          {
            number: 1,
            doc_id: 'R923',
            title: '스마트 가로등 통합관제',
            page,
            quote: null,
            client_id: null,
            field: null,
          },
        ],
        options: [],
        created_at: at,
      },
    ] satisfies MessageDto[]
  }).flat()
}

/** 처음 켰을 때 사이드바가 비어 보이지 않게 넣는 견본 대화 (계약 9번 Case 1·2의 예시, 긴 대화). 예산 답의 quote는 BE PR #23 예시 그대로 */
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
          {
            number: 1,
            doc_id: 'R923',
            title: '스마트 가로등 통합관제',
            page: 12,
            quote: '사업예산: 350,000,000원 (VAT 포함)',
            client_id: null,
            field: null,
          },
        ],
        options: [],
        created_at: '2026-12-15T10:00:05+09:00',
      },
    ],
  },
  { id: 'c_seed_long', createdAt: '2026-12-14T09:00:00+09:00', messages: longSeedMessages() },
]

/**
 * 지금 형식(계약 v2 snake_case)으로 저장된 대화인지. phase 04 목은 `message-id`·`doc-id`(계약 v1)로 저장해서,
 * 그 데이터가 남은 브라우저에서는 메시지·문서 id가 비어 출처를 찾지 못했다 (리뷰 08 발견 9).
 */
function isCurrentFormat(data: unknown): data is StoredConversation[] {
  if (!Array.isArray(data)) return false
  return data.every(
    (conversation: Partial<StoredConversation>) =>
      typeof conversation.id === 'string' &&
      Array.isArray(conversation.messages) &&
      conversation.messages.every(
        (message) =>
          typeof message.message_id === 'string' &&
          typeof message.created_at === 'string' &&
          Array.isArray(message.citations) &&
          // 공고 출처는 doc_id, 고객사 출처(BE #48)는 client_id가 있다
          message.citations.every(
            (citation) =>
              typeof citation.doc_id === 'string' || typeof citation.client_id === 'string',
          ),
      ),
  )
}

/** 저장된 대화. 없거나 예전 형식이면 견본으로 다시 시작한다(예전 데이터는 다음 저장 때 덮인다) */
function load(): StoredConversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const data: unknown = raw === null ? null : JSON.parse(raw)
    if (isCurrentFormat(data)) return data
  } catch {
    // 저장소를 못 쓰거나 깨졌으면 견본만 보여 준다.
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

/**
 * 계약 8번 (v2 snake_case): message가 있는 대화만, 최근 활동 순 50개.
 * 제목은 첫 질문 전체다(줄바꿈 그대로, BE #38). 화면에 맞게 줄이는 것은 FE가 한다.
 */
export function listConversations() {
  return load()
    .filter((c) => c.messages.length > 0)
    .sort((a, b) => lastAt(b).localeCompare(lastAt(a)))
    .slice(0, 50)
    .map((c) => ({
      conversation_id: c.id,
      title: c.messages.find((m) => m.role === 'user')?.content ?? '',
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

const PENDING_KEY = 'team2-mock-pending'

/**
 * answering 시나리오: 스트림이 끊긴 뒤 뒤에서 도는 run. 브라우저 목은 페이지 안에서 돌아 새로고침하면 메모리가 사라지므로,
 * 답이 저장될 시각(ms)을 localStorage에 남긴다. 그래서 새로고침해도 답변 중(is_answering)이 이어진다 (리뷰 06).
 */
type PendingRuns = Record<string, { question: string; readyAt: number }>

function loadPending(): PendingRuns {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) ?? '{}') as PendingRuns
  } catch {
    return {}
  }
}

function savePending(runs: PendingRuns) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(runs))
  } catch {
    // 저장소를 못 쓰면 이번 페이지 동안만 잃는다
  }
}

export function startPendingRun(conversationId: string, question: string, durationMs: number) {
  savePending({
    ...loadPending(),
    [conversationId]: { question, readyAt: Date.now() + durationMs },
  })
}

export function findPendingRun(conversationId: string) {
  return loadPending()[conversationId]
}

export function finishPendingRun(conversationId: string) {
  const runs = loadPending()
  delete runs[conversationId]
  savePending(runs)
}
