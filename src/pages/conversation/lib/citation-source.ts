import type { Citation } from '@/entities/conversation'

/** 고객사 프로필에서 근거가 있는 곳의 이름 (BE #48 계약 6번 `citations[].field`) */
const CLIENT_FIELD_LABELS = new Map([
  ['clients', '고객사 정보'],
  ['qualifications', '고객사 자격'],
  ['projects', '고객사 실적'],
  ['staff', '고객사 인력'],
])

/** 고객사 근거 종류의 이름. 모르는 값이나 null이면 "고객사"다 (phase 21) */
export function clientFieldLabel(field: string | null) {
  return (field === null ? undefined : CLIENT_FIELD_LABELS.get(field)) ?? '고객사'
}

/**
 * 출처 제목 뒤에 붙는 말: 공고 출처는 "12쪽"(page가 null이면 없음), 고객사 출처는 근거 종류.
 * 출처 목록 한 줄의 ` · …`과 낭독 이름이 같이 쓴다 (phase 21).
 */
export function citationDetail(citation: Citation) {
  if (citation.kind === 'client') return clientFieldLabel(citation.field)
  return citation.page === null ? null : `${citation.page}쪽`
}
