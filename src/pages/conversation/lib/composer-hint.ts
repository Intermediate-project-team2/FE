import type { Message } from '@/entities/conversation'

/**
 * 대화 화면 질문창의 안내 문구. 계약 v2는 마지막 메시지가 clarification이면 무엇을 입력하든 그 답으로
 * 처리하므로(resume), 그때는 되묻는 말에 답하라고 알린다.
 */
export function composerHint(last: Message | undefined) {
  if (last?.role !== 'assistant' || last.type !== 'clarification') return '이어서 질문하세요'
  return last.options.length > 0 ? '답을 입력하거나 위에서 고르세요' : '답을 입력하세요'
}
