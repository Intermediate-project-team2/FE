import type { QueryClient } from '@tanstack/react-query'

import {
  conversationKeys,
  createConversation,
  messagesPath,
  toMessage,
  type ConversationStream,
  type ErrorEventDto,
  type Message,
  type MessageDto,
  type MessagePage,
  type StatusEventDto,
} from '@/entities/conversation'
import { routes } from '@/shared/config'
import { postEventStream, type SseEvent } from '@/shared/api'

/** 스트림이 답 없이 끝났을 때(끊김)와 BE 문구가 비었을 때 보이는 문구 */
export const AGENT_FAILED_MESSAGE = '답변을 만들지 못했습니다. 다시 시도해 주세요.'

type SendOptions = {
  /** 없으면 새 대화를 만든다 (첫 화면) */
  conversationId?: string
  queryClient: QueryClient
  /** 새 대화일 때 스트림이 열리면 대화 화면으로 옮긴다 */
  navigate: (to: string) => unknown
}

/**
 * 질문을 보내고 답을 받는다 (BE 계약 5·6번, phase 04).
 * 1. 대화가 없으면 만든다.
 * 2. 질문을 메시지 캐시에 먼저 붙이고 진행 상태를 `streaming`으로 둔다. 화면은 `streamQuery`로 읽는다.
 * 3. SSE를 받는다. 스트림이 열리면 새 대화 화면으로 이동한다. 스트림 전에 거절되면(409·422 등) 되돌리고 던진다.
 * 4. status마다 진행 문구를 바꾸고, result면 답을 붙여 idle로, error나 끊김이면 failed로 둔다.
 * 돌려주는 값은 대화 id다.
 */
export async function sendMessage(
  question: string,
  { conversationId, queryClient, navigate }: SendOptions,
) {
  const id = conversationId ?? (await createConversation())
  const messagesKey = conversationKeys.messages(id)
  const streamKey = conversationKeys.stream(id)
  const setStream = (stream: ConversationStream) => queryClient.setQueryData(streamKey, stream)
  const updateMessages = (update: (messages: Message[]) => Message[]) =>
    queryClient.setQueryData<MessagePage>(messagesKey, (page) => ({
      messages: update(page?.messages ?? []),
      hasMore: page?.hasMore ?? false,
    }))

  const temp: Message = {
    messageId: `temp-${crypto.randomUUID()}`,
    role: 'user',
    type: null,
    content: question,
    citations: [],
    options: [],
    createdAt: new Date().toISOString(),
  }
  updateMessages((messages) => [...messages, temp])
  setStream({ state: 'streaming', question, status: null, step: null })

  let accepted = false
  let finished = false

  function onEvent({ event, data }: SseEvent) {
    if (event === 'status') {
      const status = JSON.parse(data) as StatusEventDto
      setStream({ state: 'streaming', question, status: status.message, step: status.step ?? null })
    } else if (event === 'accepted') {
      // FE가 제안한 이벤트 (PR #9 리뷰). 저장된 질문으로 임시 질문을 바꾼다.
      const saved = toMessage(JSON.parse(data) as MessageDto)
      updateMessages((messages) =>
        messages.map((m) => (m.messageId === temp.messageId ? saved : m)),
      )
      accepted = true
    } else if (event === 'result') {
      const answer = toMessage(JSON.parse(data) as MessageDto)
      updateMessages((messages) => [...messages, answer])
      setStream({ state: 'idle' })
      finished = true
    } else if (event === 'error') {
      const { message } = JSON.parse(data) as ErrorEventDto
      setStream({ state: 'failed', question, message: message || AGENT_FAILED_MESSAGE })
      finished = true
    }
    // 모르는 이벤트는 무시한다 (계약이 늘어도 깨지지 않게).
  }

  let opened = false
  try {
    await postEventStream(messagesPath(id), { content: question }, onEvent, {
      onOpen: () => {
        opened = true
        if (!conversationId) void navigate(routes.conversation(id))
      },
    })
  } catch (error) {
    if (!opened) {
      // 스트림 전 거절(409·422·404·500·네트워크): 보낸 적이 없으니 되돌리고 질문창이 이유를 보이게 던진다.
      updateMessages((messages) => messages.filter((m) => m.messageId !== temp.messageId))
      setStream({ state: 'idle' })
      throw error
    }
    // 스트림 도중 끊김: 아래에서 실패로 둔다.
  }

  if (!finished) setStream({ state: 'failed', question, message: AGENT_FAILED_MESSAGE })

  void queryClient.invalidateQueries({ queryKey: conversationKeys.list() })
  // accepted가 없으면 임시 질문 id를 저장된 id로 맞추려고 메시지를 다시 받는다.
  if (!accepted) void queryClient.invalidateQueries({ queryKey: messagesKey })

  return id
}
