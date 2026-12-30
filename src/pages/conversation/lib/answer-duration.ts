type TimedMessage = { role: 'user' | 'assistant'; createdAt: string }

/**
 * 답이 오는 데 걸린 초 (phase 22). 답의 `created_at`에서 바로 앞 질문의 `created_at`을 뺀다.
 * BE는 질문을 받자마자, 답은 끝난 뒤 저장하므로 기다린 시간과 거의 같다. 둘 다 초 단위다.
 * 질문이거나, 앞 질문을 아직 받지 않았거나(이전 페이지), 시각이 거꾸로·읽을 수 없으면 null이다.
 */
export function responseSeconds(messages: readonly TimedMessage[], index: number): number | null {
  const answer = messages[index]
  if (answer?.role !== 'assistant') return null
  const question = messages[index - 1]
  if (question?.role !== 'user') return null
  const ms = Date.parse(answer.createdAt) - Date.parse(question.createdAt)
  if (!Number.isFinite(ms) || ms < 0) return null
  return Math.round(ms / 1000)
}

/** "14초", "1분", "1분 5초". 0초는 "1초 미만"이다 */
export function formatSeconds(seconds: number): string {
  if (seconds < 1) return '1초 미만'
  if (seconds < 60) return `${seconds}초`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return rest === 0 ? `${minutes}분` : `${minutes}분 ${rest}초`
}
