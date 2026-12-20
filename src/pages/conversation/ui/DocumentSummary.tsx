import { useId } from 'react'
import { useQuery } from '@tanstack/react-query'

import {
  documentMetadataQuery,
  documentSummaryQuery,
  formatBudget,
  formatDate,
  formatDeadline,
  isSummaryMissing,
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
 * 출처 패널의 요약 보기 (phase 15, 계약 10·11번). 그 근거 공고의 기본 정보 아래에 "공고 요약" 항목이다.
 * 10·11번을 함께 보낸다. 기본 정보를 받지 못하면 요약 대신 오류만 보인다(근거 PDF는 보기 줄로 볼 수 있다).
 */
export function DocumentSummary({ docId, pageHref, onOpenPage }: DocumentSummaryProps) {
  const metadata = useQuery(documentMetadataQuery(docId))
  const summary = useQuery(documentSummaryQuery(docId))
  const headingId = useId()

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

  return (
    <div className="space-y-6 px-4 py-4">
      {metadata.isPending ? (
        <div className="space-y-2">
          <p role="status" className="sr-only">
            공고 정보를 불러오는 중입니다
          </p>
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ) : (
        <NoticeFacts notice={metadata.data} />
      )}

      {/* 기본 정보와 요약 항목 사이를 선으로 나누고, 제목은 항목 이름("예산")과 달리 흐린 작은 글자다 */}
      <section aria-labelledby={headingId} className="space-y-4 border-t border-border pt-5">
        <h3 id={headingId} className="text-caption font-medium text-muted-foreground">
          공고 요약
        </h3>
        {summary.isPending ? (
          <div className="space-y-3">
            <p role="status" className="sr-only">
              요약을 불러오는 중입니다
            </p>
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : summary.isError ? (
          isSummaryMissing(summary.error) ? (
            // 요약이 아직 없는 것은 오류가 아니다. BE 문구를 흐리게 보이고 기본 정보·PDF는 그대로 쓴다
            <p className="text-body text-muted-foreground">{summary.error.message}</p>
          ) : (
            <ErrorState
              error={summary.error}
              titles={{ notFound: '공고를 찾을 수 없습니다', failed: '요약을 불러오지 못했습니다' }}
              onRetry={() => void summary.refetch()}
            />
          )
        ) : summary.data.length === 0 ? (
          <p className="text-body text-muted-foreground">요약 항목이 없습니다.</p>
        ) : (
          <SummaryList items={summary.data} pageHref={pageHref} onOpenPage={onOpenPage} />
        )}
      </section>
    </div>
  )
}

/** 기본 정보 두 줄: 발주기관·공고번호, 예산·공고일·마감. 값이 없는 칸은 뺀다 (phase 13) */
function NoticeFacts({ notice }: { notice: DocumentMetadata }) {
  const who = [
    notice.organization,
    notice.noticeNumber !== null && `공고번호 ${notice.noticeNumber}`,
  ]
  const when = [
    notice.budget !== null && `예산 ${formatBudget(notice.budget)}`,
    notice.publishedAt !== null && `공고일 ${formatDate(notice.publishedAt)}`,
    notice.deadlineAt !== null && `마감 ${formatDeadline(notice.deadlineAt)}`,
  ]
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
  const shown = facts.filter((fact): fact is string => fact !== false)
  if (shown.length === 0) return null
  return (
    <p className="flex flex-wrap gap-x-4 overflow-hidden">
      {shown.map((fact) => (
        <span key={fact} className="-ms-4 flex min-w-0">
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
 * 요약 항목 (계약 11번). 배열 순서대로, 이름 바로 뒤에 쪽 링크, 아래에 값(하나면 문장, 여럿이면 목록, 없으면 "문서에 없음").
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
