/** 공고 화면의 PDF 쪽을 담는 주소 검색어 이름 (phase 13). 출처 패널의 "공고 요약 보기"도 이 이름으로 처음 쪽을 넘긴다 */
export const PAGE_PARAM = 'page'

const POSITIVE_INTEGER = /^[1-9]\d*$/

/** `?page=` 값을 읽는다. 양의 정수가 아니면 null(첫 쪽) */
export function parsePage(value: string | null) {
  if (value === null || !POSITIVE_INTEGER.test(value)) return null
  const page = Number(value)
  return Number.isSafeInteger(page) ? page : null
}

/** 쪽을 담은 검색 문자열 `?page=N` */
export function pageSearch(page: number) {
  return `?${new URLSearchParams({ [PAGE_PARAM]: String(page) })}`
}
