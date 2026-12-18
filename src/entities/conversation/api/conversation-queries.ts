import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'

import { apiClient } from '@/shared/api'

import { toConversationSummary, toMessagePage } from '../model/map-dto'
import { isAnsweringNow, type MessagePages } from '../model/message-pages'
import type {
  ConversationListDto,
  ConversationStream,
  CreateConversationDto,
  MessagePageDto,
} from '../model/types'

/** 지난 메시지를 한 번에 받는 개수 (계약 9번 limit 기본값과 같다) */
const MESSAGE_PAGE_SIZE = 20

const path = (conversationId: string) => `/conversations/${encodeURIComponent(conversationId)}`

export const conversationKeys = {
  all: ['conversations'] as const,
  list: () => [...conversationKeys.all, 'list'] as const,
  messages: (conversationId: string) =>
    [...conversationKeys.all, conversationId, 'messages'] as const,
  /** 질문을 보내는 동안의 상태 (`ConversationStream`). 서버에서 받지 않고 보내는 쪽이 쓴다 */
  stream: (conversationId: string) => [...conversationKeys.all, conversationId, 'stream'] as const,
}

/** 사이드바 대화 기록 (계약 8번, 최근 순 50개) */
export const conversationListQuery = () =>
  queryOptions({
    queryKey: conversationKeys.list(),
    queryFn: async () => {
      const dto = await apiClient.get<ConversationListDto>('/conversations')
      return dto.conversations.map(toConversationSummary)
    },
  })

/** 답변 중(`is_answering`)이면 다시 받는 간격 (ms). 계약은 "잠시 뒤 다시 조회"라고만 해서 FE가 정했다 */
const ANSWERING_REFETCH_MS = 2000

/**
 * 지난 메시지를 다시 받을지: 최신 페이지가 답변 중이면 2초마다, 아니면 받지 않는다 (계약 v2 9번, 답변 중 새로고침).
 * 다시 받을 때는 받아 둔 페이지를 모두 처음부터 다시 받는다(TanStack Query 무한 쿼리).
 */
export const messagesRefetchInterval = (data: MessagePages | undefined) =>
  isAnsweringNow(data) ? ANSWERING_REFETCH_MS : false

/**
 * 대화의 메시지 (계약 9번, phase 10). 첫 페이지는 최신 20개이고, 다음 페이지는 지금 가장 오래된 메시지 id를
 * `before`로 보내 그보다 오래된 20개를 받는다. `has_more`가 false면 다음 페이지가 없다.
 * 다시 받을 때는 첫 페이지부터 `before`를 새로 계산하므로, 그 사이 새 메시지가 생겨도 빠지거나 겹치지 않는다.
 */
export const messagesQuery = (conversationId: string) =>
  infiniteQueryOptions({
    queryKey: conversationKeys.messages(conversationId),
    queryFn: async ({ pageParam }) =>
      toMessagePage(
        await apiClient.get<MessagePageDto>(`${path(conversationId)}/messages`, {
          query: { limit: MESSAGE_PAGE_SIZE, before: pageParam },
        }),
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => (page.hasMore ? page.messages[0]?.messageId : undefined),
  })

/** 새 대화를 만든다 (계약 5번, 본문 없음). 질문은 메시지 API로 따로 보낸다 */
export async function createConversation() {
  const dto = await apiClient.post<CreateConversationDto>('/conversations')
  return dto.conversation_id
}

const IDLE: ConversationStream = { state: 'idle' }

/**
 * 질문을 보내는 동안의 상태. 서버에 묻지 않고, 보내는 쪽(features/ask-question)이 캐시에 쓴 값을 읽는다.
 * 쓴 적이 없으면 idle이다.
 */
export const streamQuery = (conversationId: string) =>
  queryOptions<ConversationStream>({
    queryKey: conversationKeys.stream(conversationId),
    queryFn: () => IDLE,
    initialData: IDLE,
    staleTime: Infinity,
  })

/** 메시지 보내기(SSE) 경로 (계약 6번) */
export const messagesPath = (conversationId: string) => `${path(conversationId)}/messages`
