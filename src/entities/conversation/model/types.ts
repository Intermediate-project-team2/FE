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

/**
 * 출처. `doc_id`와 `client_id` 중 하나만 값이 있다 (BE #48, 계약 Case 7-1).
 * 공고 출처는 `doc_id`·`page`, 고객사 프로필 출처는 `client_id`·`field`가 있고 PDF가 없다.
 */
export type CitationDto = {
  number: number
  /** 공고 식별자. 고객사 출처면 null */
  doc_id: string | null
  /** 공고 출처는 사업명, 고객사 출처는 고객사 이름 */
  title: string
  /** PDF page (1부터). null이면 첫 page. 고객사 출처는 null */
  page: number | null
  /** 근거 원문 500자 이내. 고객사 출처는 프로필의 그 행을 한 줄로 적은 글 */
  quote: string | null
  /** 고객사 식별자(C001). 공고 출처면 null */
  client_id: string | null
  /** 고객사 프로필에서 근거가 있는 곳: clients · qualifications · projects · staff. 공고 출처면 null */
  field: string | null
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
 * 6번 event: status. step은 7종이고(BE PR #23이 `summary`를 없앰 phase 18, BE #48이 `client`를 더함 phase 21)
 * 순서가 없으며, 같은 step이 여러 번 온다(`analyze`는 도구를 부를 때마다). 화면은 step으로 나누지 않고 `message`만 보인다.
 */
export type StatusEventDto = {
  step: 'analyze' | 'find' | 'client' | 'search' | 'calculate' | 'answer' | 'verify'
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

/** 공고 출처. PDF와 공고 요약을 열 수 있다 */
export type NoticeCitation = {
  kind: 'notice'
  number: number
  docId: string
  /** 사업명 */
  title: string
  page: number | null
  quote: string | null
}

/**
 * 고객사 프로필 출처 (BE #48). PDF가 없어 `docId`·`page`가 없다. `client_id`는 화면에서 쓰지 않아 옮기지 않는다.
 * `field`는 4종 유니언이 아니라 문자열이다. BE가 값을 늘려도 "고객사"로 보인다 (phase 21).
 */
export type ClientCitation = {
  kind: 'client'
  number: number
  /** 고객사 이름 */
  title: string
  field: string | null
  quote: string | null
}

export type Citation = NoticeCitation | ClientCitation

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
  | {
      state: 'streaming'
      question: string
      status: string | null
      step: string | null
      /** 보낸 시각(ms). 진행 문구 뒤의 지난 초를 여기서부터 센다 (phase 22) */
      startedAt: number
    }
  | { state: 'failed'; question: string; message: string }
