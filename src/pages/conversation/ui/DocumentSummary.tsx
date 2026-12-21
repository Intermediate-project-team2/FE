import { useId } from 'react'
import { useQuery } from '@tanstack/react-query'

import {
  documentMetadataQuery,
  formatDate,
  noticeSummary,
  type DocumentMetadata,
  type SummaryItem,
} from '@/entities/document'
import { ErrorState } from '@/shared/ui/error-state'
import { Skeleton } from '@/shared/ui/skeleton'

import { SourceLink } from './SourceLink'

type DocumentSummaryProps = {
  docId: string
  /** 요약 항목의 쪽 링크 주소(`sourceSearch`의 쪽 보기) */
  pageHref: (page: number) => string
  /** 쪽 링크를 눌렀을 때. 링크가 숨으므로 패널이 포커스를 옮긴다 */
  onOpenPage: () => void
}

/**
 * 출처 패널의 요약 보기 (phase 15·17, 계약 v6 10번). 그 근거 공고의 기본 정보, "공고 요약" 세 항목, "분류" 태그다.
 * 11번(summary)은 BE가 아직 mock이라 부르지 않고, 요약 항목도 10번 값으로 만든다(phase 17).
 * 기본 정보를 받지 못하면 오류만 보인다(근거 PDF는 보기 줄로 볼 수 있다).
 */
export function DocumentSummary({ docId, pageHref, onOpenPage }: DocumentSummaryProps) {
  const metadata = useQuery(documentMetadataQuery(docId))
  const summaryId = useId()
  const tagsId = useId()

  if (metadata.isError) {
    return (
      <div className="p-4">
        <ErrorState
          error={metadata.error}
          titles={{
            notFound: '공고를 찾을 수 없습니다',
            failed: '공고 정보를 불러오지 못했습니다',
          }}
          onRetry={() => void metadata.refetch()}
        />
      </div>
    )
  }

  const notice = metadata.data

  return (
    <div className="space-y-6 px-4 py-4">
      {notice === undefined ? (
        <div className="space-y-2">
          <p role="status" className="sr-only">
            공고 정보를 불러오는 중입니다
          </p>
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      ) : (
        <NoticeFacts notice={notice} />
      )}

      {/* 기본 정보와 요약 항목 사이를 선으로 나누고, 제목은 항목 이름("예산")과 달리 흐린 작은 글자다 */}
      <section aria-labelledby={summaryId} className="space-y-4 border-t border-border pt-5">
        <h3 id={summaryId} className="text-caption font-medium text-muted-foreground">
          공고 요약
        </h3>
        {notice === undefined ? (
          <div className="space-y-3">
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : (
          <SummaryList items={noticeSummary(notice)} pageHref={pageHref} onOpenPage={onOpenPage} />
        )}
      </section>

      {notice !== undefined && hasTags(notice) && (
        <section aria-labelledby={tagsId} className="space-y-4 border-t border-border pt-5">
          <h3 id={tagsId} className="text-caption font-medium text-muted-foreground">
            분류
          </h3>
          <NoticeTags notice={notice} />
        </section>
      )}
    </div>
  )
}

/** 기본 정보 두 줄: 발주기관·사업 유형·공고번호, 공고일. 값이 없는 칸은 뺀다 (phase 13·17) */
function NoticeFacts({ notice }: { notice: DocumentMetadata }) {
  const who = [
    notice.agency,
    notice.category,
    notice.noticeNo !== null && `공고번호 ${notice.noticeNo}`,
  ]
  const when = [notice.noticeDate !== null && `공고일 ${formatDate(notice.noticeDate)}`]
  return (
    <div className="space-y-1 text-label text-muted-foreground">
      <FactLine facts={who} />
      <FactLine facts={when} />
    </div>
  )
}

/**
 * 항목 사이 `·` (phase 13). 줄이 좁으면 항목 단위로 넘기고, 한 줄보다 긴 항목만 안에서 줄을 바꾼다. `·`은 각 항목 앞에 붙고,
 * 줄 첫 항목의 `·`은 왼쪽 밖으로 밀려 잘린다(`-ms-4` + 부모 `overflow-hidden`). 그래서 `·`으로 시작하는 줄이 없다.
 */
function FactLine({ facts }: { facts: (string | false)[] }) {
  // 계약은 발주기관·사업 유형을 늘 주지만, 빠지거나 null이어도 빈 `·`이 남지 않게 글자가 있는 칸만 둔다 (리뷰 17)
  const shown = facts.filter((fact): fact is string => typeof fact === 'string' && fact !== '')
  if (shown.length === 0) return null
  return (
    <p className="flex flex-wrap gap-x-4 overflow-hidden">
      {shown.map((fact, index) => (
        <span key={`${index}-${fact}`} className="-ms-4 flex min-w-0">
          <span aria-hidden className="w-4 shrink-0 text-center">
            ·
          </span>
          {/* 한 줄보다 길어 안에서 넘어가도 둘째 줄이 글자 첫 줄과 같은 자리에서 시작한다 */}
          <span className="min-w-0">{fact}</span>
        </span>
      ))}
    </p>
  )
}

type SummaryListProps = {
  items: SummaryItem[]
  pageHref: (page: number) => string
  onOpenPage: () => void
}

/**
 * 요약 항목. 순서대로, 이름 바로 뒤에 쪽 링크와 덧붙인 글자(`note`), 아래에 값(하나면 문장, 여럿이면 목록, 없으면 "문서에 없음").
 * 쪽 링크는 패널을 그 쪽의 PDF 보기로 바꾼다(기록을 쌓지 않음).
 */
function SummaryList({ items, pageHref, onOpenPage }: SummaryListProps) {
  return (
    <dl className="space-y-5">
      {items.map((item, index) => (
        <div key={`${index}-${item.label}`} className="space-y-1">
          <dt className="flex flex-wrap items-baseline gap-x-1">
            <span className="text-label font-medium text-foreground">{item.label}</span>
            {item.page !== null && (
              <SourceLink
                to={pageHref(item.page)}
                current={false}
                aria-label={`${item.label}, 원문 ${item.page}쪽 보기`}
                onClick={onOpenPage}
                className="-my-1 inline-flex min-h-6 shrink-0 items-center rounded-full px-2 text-caption text-brand no-underline hover:bg-brand-soft"
              >
                {item.page}쪽
              </SourceLink>
            )}
            {/* 값이 어디서 왔는지(나라장터 마감, phase 18). 누를 수 없는 글자라 Tab이 멈추지 않는다 */}
            {item.note !== null && (
              <span className="text-caption text-muted-foreground">{item.note}</span>
            )}
          </dt>
          <dd className="text-body text-foreground">
            {item.values.length === 0 ? (
              <span className="text-muted-foreground">문서에 없음</span>
            ) : item.values.length === 1 ? (
              item.values[0]
            ) : (
              <ul className="list-disc space-y-1 ps-5">
                {item.values.map((value, valueIndex) => (
                  <li key={valueIndex}>{value}</li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

const tagRows = (notice: DocumentMetadata) =>
  [
    { label: '분야', tags: notice.domain },
    { label: '기술', tags: notice.techTags },
    { label: '핵심어', tags: notice.keywords },
  ].filter((row) => row.tags.length > 0)

const hasTags = (notice: DocumentMetadata) => tagRows(notice).length > 0

/** 분류 태그 (phase 17): 분야·기술·핵심어. 누를 수 없는 글자라 포커스가 멈추지 않는다. 빈 줄은 뺀다 */
function NoticeTags({ notice }: { notice: DocumentMetadata }) {
  return (
    <dl className="space-y-2">
      {tagRows(notice).map((row) => (
        <div key={row.label} className="flex gap-3">
          <dt className="w-12 shrink-0 pt-0.5 text-caption text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0 flex-1">
            <ul className="flex flex-wrap gap-1.5">
              {row.tags.map((tag, index) => (
                <li
                  key={`${index}-${tag}`}
                  className="rounded-full bg-secondary px-2 py-0.5 text-caption text-secondary-foreground"
                >
                  {tag}
                </li>
              ))}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
  )
}
