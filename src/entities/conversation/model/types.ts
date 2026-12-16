// BE API 가정 (docs/phases/03-app-shell.md "API", docs/architecture.md 3장). BE와 합의하면 바꾼다.

/** 사이드바 대화 기록 한 줄 */
export type ConversationSummary = {
  id: string
  /** 첫 질문 */
  title: string
  updated_at: string
}

export type ConversationListResponse = { threads: ConversationSummary[] }

/** 대화 하나. 턴(질문-답 묶음)은 phase 04에서 더한다. */
export type Conversation = {
  id: string
  title: string
  created_at: string
  updated_at: string
}

export type CreateConversationResponse = { id: string; title: string }
