/**
 * 긴 글을 제목으로 줄인다. 줄바꿈·연속 공백은 공백 하나로 바꾸고, `max`자를 넘으면 자르고 "…"를 붙인다.
 * 기본 30자는 BE 대화 제목 규칙(첫 질문 앞 30자, API 계약 8번)과 같다.
 */
export function shortTitle(text: string, max = 30) {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max)}…` : flat
}
