import { queryOptions } from '@tanstack/react-query'

import { apiClient } from '@/shared/api'

import type {
  CreateConversationResponse,
  Conversation,
  ConversationListResponse,
} from '../model/types'

export const conversationKeys = {
  all: ['conversations'] as const,
  list: () => [...conversationKeys.all, 'list'] as const,
  detail: (threadId: string) => [...conversationKeys.all, 'detail', threadId] as const,
}

/** 사이드바 대화 기록 (최근 순) */
export const conversationListQuery = () =>
  queryOptions({
    queryKey: conversationKeys.list(),
    queryFn: () => apiClient.get<ConversationListResponse>('/threads'),
  })

export const conversationQuery = (threadId: string) =>
  queryOptions({
    queryKey: conversationKeys.detail(threadId),
    queryFn: () => apiClient.get<Conversation>(`/threads/${encodeURIComponent(threadId)}`),
  })

/** 질문으로 새 대화를 만든다. 대화 제목은 BE가 정한다 (지금은 첫 질문). */
export const createConversation = (question: string) =>
  apiClient.post<CreateConversationResponse>('/threads', { question })
