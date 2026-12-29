// BE API 계약 (team2-rfp-insight PR #9, docs/API.md Draft v2 `00933cb`). 계약이 바뀌면 *Dto와 map-dto.ts만 바꾼다.
// 화면 코드는 *Dto가 아니라 아래 camelCase 타입만 쓴다.

// ── 계약 그대로 (snake_case) ─────────────────────────────────────

/** 8번 GET /conversations의 한 줄 */
export type ConversationSummaryDto = {
  conversation_id: string
  /** 첫 질문 전체(줄바꿈 그대로, BE #38). 화면에 맞게 줄이는 것은 FE가 한다(`shortTitle`) */
  title: string
  updated_at: string
}

export type ConversationListDto = { conversations: ConversationSummaryDto[] }

/** 5번 POST /conversations */
export type CreateConversationDto = { conversation_id: string }

export type CitationDto = {
  number: number
  doc_id: string
  title: string
  /** PDF page (1부터). null이면 첫 page */
  page: number | null
  /** 근거 원문 500자 이내 */
  quote: string | null
}

export type MessageType = 'answer' | 'clarification' | 'abstain'

/** 6번 event: result, 9번 messages[] */
export type MessageDto = {
  message_id: string
  role: 'user' | 'assistant'
  /** 사용자 메시지면 null */
  type: MessageType | null
  /** Markdown */
  content: string
  citations: CitationDto[]
  /** clarification의 선택지 */
  options: string[]
  created_at: string
}

/** 9번 GET /conversations/{conversation_id}/messages */
export type MessagePageDto = {
  messages: MessageDto[]
  has_more: boolean
  /** 마지막 질문의 답변을 만드는 중. true면 잠시 뒤 다시 조회 (답변 중 새로고침) */
  is_answering: boolean
}

/**
 * 6번 event: status. step은 6종이고(BE PR #23이 `summary`를 없앰, phase 18) 순서가 없으며,
 * 같은 step이 여러 번 온다(`analyze`는 도구를 부를 때마다). 화면은 step으로 나누지 않고 `message`만 보인다.
 */
export type StatusEventDto = {
  step: 'analyze' | 'find' | 'search' | 'calculate' | 'answer' | 'verify'
  message: string
}

/** 6번 event: error (스트림 시작 후) */
export type ErrorEventDto = { code: string; message: string }

// ── 화면용 (camelCase) ────────────────────────────────────────────

export type ConversationSummary = {
  conversationId: string
  title: string
  updatedAt: string
}

export type Citation = {
  number: number
  docId: string
  title: string
  page: number | null
  quote: string | null
}

export type Message = {
  messageId: string
  role: 'user' | 'assistant'
  type: MessageType | null
  content: string
  citations: Citation[]
  options: string[]
  createdAt: string
}

export type MessagePage = { messages: Message[]; hasMore: boolean; isAnswering: boolean }

/**
 * 질문을 보내는 동안의 상태 (쿼리 캐시 `conversationKeys.stream(id)`).
 * 첫 질문은 보내는 도중에 화면이 바뀌어서 컴포넌트가 아니라 캐시에 둔다 (phase 04).
 */
export type ConversationStream =
  | { state: 'idle' }
  | { state: 'streaming'; question: string; status: string | null; step: string | null }
  | { state: 'failed'; question: string; message: string }
