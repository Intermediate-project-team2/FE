/** 패널에 열린 출처를 담는 주소 검색어 이름 (phase 08) */
export const SOURCE_PARAM = 'source'

export type SourceRef = { messageId: string; number: number }

/**
 * 출처를 여는 검색 문자열 `?source={message_id}:{n}`. 지금 대화 주소에 붙는다(phase 08).
 * 패널은 늘 근거(quote와 근거 쪽 PDF)다. 요약·쪽 보기(phase 15의 `view`·`page`)는 phase 23에서 없앴고,
 * 예전 주소에 남아 있어도 읽지 않는다.
 */
export function sourceSearch(messageId: string, number: number) {
  return `?${new URLSearchParams({ [SOURCE_PARAM]: `${messageId}:${number}` })}`
}

const NUMBER = /^[1-9]\d*$/

/** `?source=` 값을 읽는다. id에 `:`가 있을 수 있어 마지막 `:` 뒤를 번호로 본다. 형식이 틀리면 null */
export function parseSource(value: string | null): SourceRef | null {
  if (value === null) return null
  const at = value.lastIndexOf(':')
  const messageId = value.slice(0, at)
  const number = value.slice(at + 1)
  if (at < 0 || messageId === '' || !NUMBER.test(number)) return null
  return { messageId, number: Number(number) }
}

/** 출처 링크가 패널을 처음 열 때 기록에 남기는 표시. 닫기 버튼이 이 기록으로 돌아간다(뒤로 가기) */
export const OPENED_BY_SOURCE_LINK = { sourcePanel: true } as const

/** 지금 기록이 출처 링크로 패널을 연 것인지. 아니면(주소로 바로 들어옴) 닫기는 주소에서 출처만 뺀다 */
export function openedBySourceLink(state: unknown) {
  return typeof state === 'object' && state !== null && 'sourcePanel' in state
}
