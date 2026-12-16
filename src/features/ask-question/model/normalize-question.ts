/**
 * 보낼 질문으로 다듬는다. 앞뒤 공백을 지우고, 비었으면 null (보내지 않음).
 * 길이는 제한하지 않는다. 상한은 BE가 정하고, 넘으면 422로 이유를 알려 준다 (phase 05).
 */
export function normalizeQuestion(raw: string): string | null {
  const question = raw.trim()
  return question.length === 0 ? null : question
}
