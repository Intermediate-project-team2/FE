// BE API 계약 초안 (team2-rfp-insight PR #9, docs/API.md Draft v1). 계약이 바뀌면 *Dto와 map-dto.ts만 바꾼다.
// 화면 코드는 *Dto가 아니라 아래 camelCase 타입만 쓴다.

// ── 계약 그대로 (kebab-case) ──────────────────────────────────────

/** 8번 GET /conversations의 한 줄 */
export type ConversationSummaryDto = {
  'conversation-id': string
  /** 첫 질문의 앞 30자 */
  title: string
  'updated-at': string
}

export type ConversationListDto = { conversations: ConversationSummaryDto[] }

/** 5번 POST /conversations */
export type CreateConversationDto = { 'conversation-id': string }

export type CitationDto = {
  number: number
  'doc-id': string
  title: string
  /** PDF page (1부터). null이면 첫 page */
  page: number | null
  /** 근거 원문 500자 이내 */
  quote: string | null
}

export type MessageType = 'answer' | 'clarification' | 'abstain'

/** 6번 event: result, 9번 messages[] */
export type MessageDto = {
  'message-id': string
  role: 'user' | 'assistant'
  /** 사용자 메시지면 null */
  type: MessageType | null
  /** Markdown */
  content: string
  citations: CitationDto[]
  /** clarification의 선택지 */
  options: string[]
  'created-at': string
}

/** 9번 GET /conversations/{id}/messages */
export type MessagePageDto = { messages: MessageDto[]; 'has-more': boolean }

/** 6번 event: status. `step`은 FE가 제안한 키다(PR #9 리뷰). 없을 수 있다 */
export type StatusEventDto = { message: string; step?: string }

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

export type MessagePage = { messages: Message[]; hasMore: boolean }

/**
 * 질문을 보내는 동안의 상태 (쿼리 캐시 `conversationKeys.stream(id)`).
 * 첫 질문은 보내는 도중에 화면이 바뀌어서 컴포넌트가 아니라 캐시에 둔다 (phase 04).
 */
export type ConversationStream =
  | { state: 'idle' }
  | { state: 'streaming'; question: string; status: string | null; step: string | null }
  | { state: 'failed'; question: string; message: string }
