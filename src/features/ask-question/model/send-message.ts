import type { QueryClient } from '@tanstack/react-query'

import {
  conversationKeys,
  createConversation,
  messagesPath,
  toMessage,
  updateLatestPage,
  type ConversationStream,
  type ErrorEventDto,
  type Message,
  type MessageDto,
  type MessagePages,
  type StatusEventDto,
} from '@/entities/conversation'
import { routes } from '@/shared/config'
import { ApiError, postEventStream, type SseEvent } from '@/shared/api'

/** AGENT_FAILED의 BE 문구가 비었을 때 보이는 문구 */
export const AGENT_FAILED_MESSAGE = '답변을 만들지 못했습니다. 다시 시도해 주세요.'

type SendOptions = {
  /** 없으면 새 대화를 만든다 (첫 화면) */
  conversationId?: string
  queryClient: QueryClient
  /** 새 대화일 때 스트림이 열리면 대화 화면으로 옮긴다 */
  navigate: (to: string) => unknown
  /**
   * 답 없이 끝난 질문을 같은 내용으로 다시 보낼 때. 계약 v2는 새로 저장하지 않고 그 질문으로 다시 실행하므로
   * 임시 질문을 붙이지 않는다.
   */
  retry?: boolean
}

/**
 * 질문을 보내고 답을 받는다 (BE 계약 v2 5·6번, phase 04·06).
 * 1. 대화가 없으면 만든다.
 * 2. 질문을 메시지 캐시에 먼저 붙이고(다시 보내기면 붙이지 않음) 진행 상태를 `streaming`으로 둔다. 화면은 `streamQuery`로 읽는다.
 * 3. SSE를 받는다. 스트림이 열리면 새 대화 화면으로 이동한다. 스트림 전에 거절되면(409·422 등) 되돌리고 던진다.
 * 4. status마다 진행 문구를 바꾸고, result면 답을 붙여 idle로, error면 failed로 둔다.
 *    답 없이 끊기면 실패로 단정하지 않는다. 계약 v2는 끊겨도 run을 끝까지 돌리므로 idle로 두고 메시지를 다시 받는다
 *    (답변 중이면 is_answering으로, 끝났으면 답이나 재시도 버튼으로 이어진다).
 * 돌려주는 값은 대화 id다.
 */
export async function sendMessage(
  question: string,
  { conversationId, queryClient, navigate, retry = false }: SendOptions,
) {
  const id = conversationId ?? (await createConversation())
  const messagesKey = conversationKeys.messages(id)
  const streamKey = conversationKeys.stream(id)
  const setStream = (stream: ConversationStream) => queryClient.setQueryData(streamKey, stream)
  // 새 질문과 답은 최신 페이지에 붙인다. 받아 둔 이전 페이지는 건드리지 않는다 (phase 10).
  const updateMessages = (update: (messages: Message[]) => Message[]) =>
    queryClient.setQueryData<MessagePages>(messagesKey, (data) =>
      updateLatestPage(data, (page) => ({ ...page, messages: update(page.messages) })),
    )

  const temp: Message = {
    messageId: `temp-${crypto.randomUUID()}`,
    role: 'user',
    type: null,
    content: question,
    citations: [],
    options: [],
    createdAt: new Date().toISOString(),
  }
  if (!retry) updateMessages((messages) => [...messages, temp])
  const startedAt = Date.now()
  setStream({ state: 'streaming', question, status: null, step: null, startedAt })

  // run이 끝났다. 보내는 도중 메시지를 다시 받아 is_answering: true가 남아 있으면
  // 답이 온 뒤에도 "답변을 만드는 중"이 보이고 질문창이 막히므로 끈다 (리뷰 06).
  const runEnded = () =>
    queryClient.setQueryData<MessagePages>(
      messagesKey,
      (data) => data && updateLatestPage(data, (page) => ({ ...page, isAnswering: false })),
    )

  let accepted = false
  let finished = false

  function onEvent({ event, data }: SseEvent) {
    if (event === 'status') {
      const status = JSON.parse(data) as StatusEventDto
      setStream({
        state: 'streaming',
        question,
        status: status.message,
        step: status.step,
        startedAt,
      })
    } else if (event === 'accepted') {
      // 계약 v2: 질문을 저장한 직후 첫 이벤트로 온다. 임시 질문을 저장된 질문으로 바꾼다.
      // 같은 질문을 다시 보낸 경우 BE가 기존 질문(같은 message_id)을 주므로, 이미 있으면 하나만 남긴다.
      const saved = toMessage(JSON.parse(data) as MessageDto)
      updateMessages((messages) => {
        const same = (m: Message) =>
          m.messageId === temp.messageId || m.messageId === saved.messageId
        const at = messages.findIndex(same)
        const rest = messages.filter((m) => !same(m))
        // 원래 자리(임시 질문이나 기존 질문이 처음 나온 곳)에 저장된 질문을 하나만 둔다.
        return at === -1 ? [...rest, saved] : [...rest.slice(0, at), saved, ...rest.slice(at)]
      })
      accepted = true
    } else if (event === 'result') {
      const answer = toMessage(JSON.parse(data) as MessageDto)
      updateMessages((messages) => [...messages, answer])
      setStream({ state: 'idle' })
      finished = true
      runEnded()
    } else if (event === 'error') {
      const { message } = JSON.parse(data) as ErrorEventDto
      setStream({ state: 'failed', question, message: message || AGENT_FAILED_MESSAGE })
      finished = true
      runEnded()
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
      if (!retry)
        updateMessages((messages) => messages.filter((m) => m.messageId !== temp.messageId))
      setStream({ state: 'idle' })
      // 409: 다른 곳(다른 탭)에서 보낸 질문에 답하는 중이다. 다시 받으면 그 질문과 is_answering이 와서
      // 답변 중 화면(진행 문구, 질문창 막기, 2초마다 다시 받기)이 이어진다 (phase 14).
      if (error instanceof ApiError && error.status === 409)
        void queryClient.invalidateQueries({ queryKey: messagesKey })
      throw error
    }
    // 스트림 도중 끊김: 아래에서 실패로 둔다.
  }

  void queryClient.invalidateQueries({ queryKey: conversationKeys.list() })
  if (!finished) {
    // 답 없이 끊김: run은 BE에서 계속된다. 다시 받아 is_answering이나 저장된 답을 본다 (계약 v2).
    setStream({ state: 'idle' })
    void queryClient.invalidateQueries({ queryKey: messagesKey })
  } else if (!accepted) {
    // accepted가 오지 않은 응답이면 임시 질문 id를 저장된 id로 맞추려고 다시 받는다.
    void queryClient.invalidateQueries({ queryKey: messagesKey })
  }

  return id
}
