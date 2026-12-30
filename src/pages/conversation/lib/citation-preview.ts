import type { Citation } from '@/entities/conversation'
import { formatDeadline, type DocumentMetadata } from '@/entities/document'

/** 카드 맨 아래 안내: 누르면 무엇이 열리는지 (phase 23). 공고는 근거 쪽, 고객사는 PDF가 없어 근거 전체다 */
export function previewHint(citation: Citation) {
  if (citation.kind === 'client') return '누르면 근거 전체'
  return citation.page === null ? '누르면 원문' : `누르면 원문 ${citation.page}쪽`
}

const number = new Intl.NumberFormat('ko-KR')
const EOK = 100_000_000
const MAN = 10_000

/**
 * 카드의 예산은 줄여 쓴다 (phase 23). 원 단위 전체 금액과 VAT는 PDF에서 본다.
 * - 1억 이상: `N.N억 원`(소수 첫째 자리 반올림, `.0`은 뺌). 100억 이상은 소수 없이.
 * - 1억 미만: `N,NNN만 원`(만 단위 반올림). 반올림해 1억이 되면 억으로.
 * - 1만 미만: `N원`.
 * 부동소수 곱셈(15.15 × 10)은 아래로 틀어지므로 정수 나눗셈으로 반올림한다.
 */
export function formatBudgetShort(budget: number) {
  if (budget < MAN) return `${number.format(budget)}원`
  const man = Math.round(budget / MAN)
  if (man < EOK / MAN) return `${number.format(man)}만 원`
  if (budget >= 100 * EOK) return `${number.format(Math.round(budget / EOK))}억 원`
  const tenths = Math.round(budget / (EOK / 10))
  return `${number.format(tenths / 10)}억 원`
}

export type PreviewFact = {
  kind: 'agency' | 'budget' | 'duration' | 'deadline'
  /** 화면 읽기용 이름. 화면에는 아이콘이 대신한다 */
  label: string
  text: string
}

/**
 * 카드의 공고 정보 한 줄 (phase 23): 발주기관·예산·사업기간·제출마감. 값이 없는 칸은 뺀다("문서에 없음"을 늘어놓지 않는다).
 * 사업기간은 원문 표현이 먼저고 없으면 일수(phase 17), 나라장터에서 가져온 마감은 `(나라장터)`를 붙인다(phase 18).
 */
export function previewFacts(notice: DocumentMetadata): PreviewFact[] {
  const facts: PreviewFact[] = []
  if (notice.agency !== '') facts.push({ kind: 'agency', label: '발주기관', text: notice.agency })
  if (notice.budget !== null) {
    facts.push({ kind: 'budget', label: '예산', text: formatBudgetShort(notice.budget) })
  }
  const duration =
    notice.durationText ?? (notice.durationDays === null ? null : `${notice.durationDays}일`)
  if (duration !== null) facts.push({ kind: 'duration', label: '사업기간', text: duration })
  if (notice.deadline !== null) {
    const source = notice.deadlineSource === '나라장터' ? ' (나라장터)' : ''
    facts.push({
      kind: 'deadline',
      label: '제출마감',
      text: `${formatDeadline(notice.deadline)} 마감${source}`,
    })
  }
  return facts
}
