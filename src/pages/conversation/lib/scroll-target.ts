import type { ConversationStream, Message } from '@/entities/conversation'
import type { ScrollTarget } from '@/shared/lib/dom'

/** 메시지 블록의 요소 id. 답이 오면 그 블록으로 스크롤한다 */
export const messageElementId = (messageId: string) => `message-${messageId}`

/**
 * 대화 화면이 지금 어디로 스크롤할지 (phase 10). 화면은 `key`가 바뀔 때만 옮긴다.
 * - 보내는 중: 맨 아래(내 질문과 진행 상태). 임시 질문이 저장된 질문으로 바뀌거나 진행 문구가 바뀌어도 같은 key.
 * - 보내다 실패: 맨 아래(실패 문구와 다시 묻기).
 * - 마지막이 답: 그 답의 첫 줄이 화면 위쪽에. 스트림으로 왔든, 답변 중 다시 받기로 왔든 같다.
 * - 그 밖(답을 기다리는 질문, 빈 대화): 옮기지 않는다.
 * 이전 메시지를 받아도 마지막 메시지는 그대로라 key가 바뀌지 않는다.
 */
export function scrollTarget(stream: ConversationStream, last: Message | undefined): ScrollTarget {
  if (stream.state === 'streaming') return { key: `sending:${stream.question}`, to: 'end' }
  if (stream.state === 'failed') return { key: `failed:${stream.question}`, to: 'end' }
  if (last === undefined) return { key: 'empty', to: 'stay' }
  if (last.role === 'assistant') {
    return {
      key: `answer:${last.messageId}`,
      to: 'element',
      elementId: messageElementId(last.messageId),
    }
  }
  return { key: `question:${last.messageId}`, to: 'stay' }
}
