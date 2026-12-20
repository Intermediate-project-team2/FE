/** 패널에 열린 출처를 담는 주소 검색어 이름 (phase 08) */
export const SOURCE_PARAM = 'source'

export type SourceRef = { messageId: string; number: number }

/**
 * 패널의 보기 (phase 15). 근거는 quote와 근거 쪽 PDF, 요약은 그 근거 공고의 기본 정보와 요약,
 * 쪽은 요약 항목에서 연 PDF 쪽이다.
 */
export type SourceView = { kind: 'citation' } | { kind: 'summary' } | { kind: 'page'; page: number }

const VIEW_PARAM = 'view'
const PAGE_PARAM = 'page'

/**
 * 출처를 여는 검색 문자열 `?source={message_id}:{n}`. 지금 대화 주소에 붙는다.
 * 보기가 요약이면 `&view=summary`, 쪽이면 `&page=N`을 붙인다. 근거는 붙이지 않는다(phase 08 주소 그대로).
 */
export function sourceSearch(
  messageId: string,
  number: number,
  view: SourceView = { kind: 'citation' },
) {
  const params = new URLSearchParams({ [SOURCE_PARAM]: `${messageId}:${number}` })
  if (view.kind === 'summary') params.set(VIEW_PARAM, 'summary')
  if (view.kind === 'page') params.set(PAGE_PARAM, String(view.page))
  return `?${params}`
}

const NUMBER = /^[1-9]\d*$/

/** 주소에서 패널의 보기를 읽는다. `view=summary`가 먼저고, 양의 정수 `page`면 쪽, 아니면 근거다 */
export function parseSourceView(params: URLSearchParams): SourceView {
  if (params.get(VIEW_PARAM) === 'summary') return { kind: 'summary' }
  const page = params.get(PAGE_PARAM)
  if (page !== null && NUMBER.test(page)) return { kind: 'page', page: Number(page) }
  return { kind: 'citation' }
}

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
