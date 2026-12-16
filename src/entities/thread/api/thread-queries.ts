import { queryOptions } from '@tanstack/react-query'

import { apiClient } from '@/shared/api'

import type { CreateThreadResponse, Thread, ThreadListResponse } from '../model/types'

export const threadKeys = {
  all: ['threads'] as const,
  list: () => [...threadKeys.all, 'list'] as const,
  detail: (threadId: string) => [...threadKeys.all, 'detail', threadId] as const,
}

/** 사이드바 대화 기록 (최근 순) */
export const threadListQuery = () =>
  queryOptions({
    queryKey: threadKeys.list(),
    queryFn: () => apiClient.get<ThreadListResponse>('/threads'),
  })

export const threadQuery = (threadId: string) =>
  queryOptions({
    queryKey: threadKeys.detail(threadId),
    queryFn: () => apiClient.get<Thread>(`/threads/${encodeURIComponent(threadId)}`),
  })

/** 질문으로 새 대화를 만든다. 대화 제목은 BE가 정한다 (지금은 첫 질문). */
export const createThread = (question: string) =>
  apiClient.post<CreateThreadResponse>('/threads', { question })
