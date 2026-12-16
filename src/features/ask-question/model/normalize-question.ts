/** 질문 최대 길이. 목 API(app/mocks/handlers.ts)와 같게 둔다. BE와 합의하면 바꾼다. */
export const MAX_QUESTION_LENGTH = 1000

/** 보낼 질문으로 다듬는다. 앞뒤 공백을 지우고, 비었거나 너무 길면 null (보내지 않음). */
export function normalizeQuestion(raw: string): string | null {
  const question = raw.trim()
  if (question.length === 0 || question.length > MAX_QUESTION_LENGTH) return null
  return question
}
