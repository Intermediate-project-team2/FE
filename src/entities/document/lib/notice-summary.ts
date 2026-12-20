import type { DocumentMetadata, SummaryItem } from '../model/types'
import { formatBudget, formatDeadline } from './format-notice'

const valuesOf = (value: string | null) => (value === null ? [] : [value])

/**
 * 출처 패널 "공고 요약" 항목 (phase 17). 11번(summary)이 아직 BE mock이라 metadata(10번)의 예산·사업기간·제출마감을
 * PDF 쪽과 함께 보인다. 값이 없으면 빈 목록("문서에 없음")이다.
 * 사업기간은 원문 표현을 먼저 쓴다. 일수는 데이터 파트 값에 개월 × 30이 섞여 있어 원문이 없을 때만 쓴다.
 */
export function noticeSummary(notice: DocumentMetadata): SummaryItem[] {
  const duration =
    notice.durationText ?? (notice.durationDays === null ? null : `${notice.durationDays}일`)
  return [
    {
      label: '예산',
      values: valuesOf(
        notice.budget === null ? null : formatBudget(notice.budget, notice.vatIncluded),
      ),
      page: notice.budgetPage,
    },
    { label: '사업기간', values: valuesOf(duration), page: notice.durationPage },
    {
      label: '제출마감',
      values: valuesOf(notice.deadline === null ? null : formatDeadline(notice.deadline)),
      page: notice.deadlinePage,
    },
  ]
}
