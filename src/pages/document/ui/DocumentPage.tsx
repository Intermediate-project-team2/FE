import { useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowUpRight, XIcon } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'

import {
  conversationHref,
  documentMetadataQuery,
  DocumentPdf,
  documentPdfUrl,
  documentSummaryQuery,
  formatBudget,
  formatDate,
  formatDeadline,
  isSummaryMissing,
  type DocumentMetadata,
  type SummaryItem,
} from '@/entities/document'
import { routes } from '@/shared/config'
import { useDocumentTitle, useMediaQuery } from '@/shared/lib/dom'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { Sheet, SheetContent, SheetTitle } from '@/shared/ui/sheet'
import { Skeleton } from '@/shared/ui/skeleton'

import { PAGE_PARAM, pageSearch, parsePage } from '../lib/page-param'

/** 요약과 PDF를 나란히 둘 수 있는 폭 (Tailwind `xl`, 출처 원문 패널과 같은 기준). 좁으면 PDF가 대화상자다 */
const SIDE_BY_SIDE = '(min-width: 80rem)'

/** 본문 좌우 여백. 머리와 요약 칸이 같은 왼쪽 줄에 선다 */
const GUTTER = 'px-4 md:px-10'

/**
 * 공고 화면 (phase 13, 계약 10·11번). 머리에 사업명과 기본 정보, 아래 왼쪽에 공고 요약, 오른쪽에 원문 PDF.
 * PDF 쪽은 주소의 `?page=N`이다. 요약 항목의 쪽 링크가 기록을 쌓지 않고 바꾼다.
 * 좁은 화면은 PDF를 두지 않고, 쪽 링크나 "원문 보기"를 누르면 PDF가 화면을 덮는 대화상자로 열린다.
 */
export function DocumentPage() {
  const { docId = '' } = useParams()
  // 다른 공고로 옮기면 대화상자 상태가 남지 않게 공고마다 새로 그린다
  return <DocumentView key={docId} docId={docId} />
}

function DocumentView({ docId }: { docId: string }) {
  // 10·11번을 함께 보낸다 (계약 순서도의 par)
  const metadata = useQuery(documentMetadataQuery(docId))
  const summary = useQuery(documentSummaryQuery(docId))
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const sideBySide = useMediaQuery(SIDE_BY_SIDE)
  const [dialogOpen, setDialogOpen] = useState(false)
  // 대화상자를 연 버튼·쪽 링크. 대화상자(Radix)는 자기 Trigger로만 포커스를 돌려주므로 닫힌 뒤 여기로 보낸다
  const openerRef = useRef<HTMLElement | null>(null)
  const openDialog = (event: MouseEvent<HTMLElement>) => {
    openerRef.current = event.currentTarget
    setDialogOpen(true)
  }
  const page = parsePage(searchParams.get(PAGE_PARAM))
  const backHref = conversationHref(location.state)
  useDocumentTitle(metadata.data?.title)

  if (metadata.isPending) {
    return (
      <DocumentMain>
        <div className={`space-y-4 py-12 md:py-20 ${GUTTER}`}>
          <p role="status" className="sr-only">
            공고를 불러오는 중입니다
          </p>
          <Skeleton className="h-8 w-2/3 max-w-xl" />
          <Skeleton className="h-4 w-1/2 max-w-md" />
          <Skeleton className="h-4 w-3/5 max-w-lg" />
        </div>
      </DocumentMain>
    )
  }

  if (metadata.isError) {
    return (
      <DocumentMain>
        <div className={`mx-auto w-full max-w-192 py-12 md:py-20 ${GUTTER}`}>
          <h1 className="sr-only">공고</h1>
          <ErrorState
            error={metadata.error}
            titles={{ notFound: '공고를 찾을 수 없습니다', failed: '공고를 불러오지 못했습니다' }}
            onRetry={() => void metadata.refetch()}
            action={
              <Button asChild variant="outline">
                <Link to={routes.home}>첫 화면으로</Link>
              </Button>
            }
          />
        </div>
      </DocumentMain>
    )
  }

  const notice = metadata.data

  return (
    <DocumentMain>
      <header className={`space-y-3 pt-12 pb-8 md:pt-20 ${GUTTER} xl:border-b xl:border-border`}>
        {backHref !== null && <BackToConversation href={backHref} />}
        <h1 className="text-h1 font-semibold text-balance text-foreground">{notice.title}</h1>
        <NoticeFacts notice={notice} />
        {!sideBySide && (
          <Button variant="outline" size="sm" onClick={openDialog}>
            원문 보기
          </Button>
        )}
      </header>

      <div className="flex min-w-0 flex-1">
        <section
          aria-labelledby="document-summary-heading"
          className={`min-w-0 flex-1 space-y-6 pb-12 md:pb-20 xl:pt-8 ${GUTTER} xl:w-2/5 xl:min-w-80 xl:flex-none`}
        >
          <h2 id="document-summary-heading" className="text-h3 font-medium text-foreground">
            공고 요약
          </h2>
          <div className="max-w-192">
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
                  titles={{
                    notFound: '공고를 찾을 수 없습니다',
                    failed: '요약을 불러오지 못했습니다',
                  }}
                  onRetry={() => void summary.refetch()}
                />
              )
            ) : summary.data.length === 0 ? (
              <p className="text-body text-muted-foreground">요약 항목이 없습니다.</p>
            ) : (
              <SummaryList
                items={summary.data}
                page={page}
                onOpenPage={sideBySide ? undefined : openDialog}
              />
            )}
          </div>
        </section>

        {sideBySide && (
          <div className="sticky top-0 flex h-svh min-w-0 flex-1 flex-col border-l border-border">
            <PdfHeader notice={notice} page={page} />
            <div className="min-h-0 flex-1">
              <DocumentPdf docId={notice.docId} title={notice.title} page={page} />
            </div>
          </div>
        )}
      </div>

      {!sideBySide && (
        <Sheet open={dialogOpen} onOpenChange={setDialogOpen}>
          <SheetContent
            side="right"
            showCloseButton={false}
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              openerRef.current?.focus()
            }}
            className="w-full max-w-none gap-0 p-0 sm:max-w-2xl"
          >
            <div className="flex h-full flex-col">
              <PdfHeader notice={notice} page={page} onClose={() => setDialogOpen(false)} />
              <div className="min-h-0 flex-1">
                <DocumentPdf docId={notice.docId} title={notice.title} page={page} />
              </div>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </DocumentMain>
  )
}

/** 공고 화면 본문. 다른 화면(`PageMain`, 최대 768px)과 달리 PDF를 나란히 두려고 남은 폭을 다 쓴다 */
function DocumentMain({ children }: { children: ReactNode }) {
  return <main className="flex min-w-0 flex-1 flex-col">{children}</main>
}

/**
 * 출처 패널에서 왔을 때만 두는 "← 대화로 돌아가기". 누르면 뒤로 가기라 대화가 패널이 열린 채로, 보던 자리에 돌아온다.
 * 주소는 그 대화라 Ctrl·Cmd+클릭이면 새 탭에 열린다.
 */
function BackToConversation({ href }: { href: string }) {
  const navigate = useNavigate()
  return (
    <Link
      to={href}
      className="-ms-1 inline-flex items-center gap-1 rounded-md py-1 ps-1 pe-2 text-label text-muted-foreground no-underline hover:text-foreground"
      onClick={(event) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        ) {
          return
        }
        event.preventDefault()
        void navigate(-1)
      }}
    >
      <ArrowLeft aria-hidden className="size-4" />
      대화로 돌아가기
    </Link>
  )
}

/** 머리의 기본 정보 두 줄: 발주기관·공고번호, 예산·공고일·마감. 값이 없는 칸은 뺀다 */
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
    <div className="space-y-1 text-body text-muted-foreground">
      <FactLine facts={who} />
      <FactLine facts={when} />
    </div>
  )
}

/**
 * 항목 사이 `·`. 줄이 좁으면 항목 단위로 넘기고, 한 줄보다 긴 항목만 안에서 줄을 바꾼다. `·`은 각 항목 앞에 붙고, 줄 첫 항목의 `·`은 왼쪽 밖으로 밀려
 * 잘린다(`-ms-4` + 부모 `overflow-hidden`). 그래서 줄이 넘어가도 `·`으로 시작하는 줄이 없다.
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
  /** 지금 PDF 쪽 */
  page: number | null
  /** 좁은 화면: 쪽 링크를 누르면 PDF 대화상자를 연다 */
  onOpenPage?: (event: MouseEvent<HTMLElement>) => void
}

/**
 * 요약 항목 (계약 11번). 배열 순서대로, 이름과 쪽 링크, 값(하나면 문장, 여럿이면 목록, 없으면 "문서에 없음").
 * 쪽 링크는 주소의 `?page=`를 기록을 쌓지 않고 바꾼다. 들어온 기록(대화로 돌아갈 주소)은 그대로 넘긴다.
 */
function SummaryList({ items, page, onOpenPage }: SummaryListProps) {
  const location = useLocation()
  return (
    <dl className="space-y-5">
      {items.map((item, index) => (
        <div key={`${index}-${item.label}`} className="space-y-1">
          <dt className="flex items-baseline justify-between gap-3">
            <span className="text-label font-medium text-foreground">{item.label}</span>
            {item.page !== null && (
              <Link
                to={pageSearch(item.page)}
                replace
                preventScrollReset
                state={location.state}
                aria-label={`${item.label}, 원문 ${item.page}쪽 보기`}
                aria-current={item.page === page ? 'true' : undefined}
                onClick={onOpenPage}
                className="-my-1 inline-flex min-h-6 shrink-0 items-center rounded-full px-2 text-caption text-brand no-underline hover:bg-brand-soft aria-[current=true]:bg-brand-soft"
              >
                {item.page}쪽
              </Link>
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

/**
 * PDF 위 작은 머리: "원문"과 쪽, 새 탭에서 열기. 좁은 화면 대화상자에서는 제목(대화상자 이름)과 닫기가 붙는다.
 */
function PdfHeader({
  notice,
  page,
  onClose,
}: {
  notice: DocumentMetadata
  page: number | null
  onClose?: () => void
}) {
  const dialog = onClose !== undefined
  return (
    <div className="flex items-center gap-1 border-b border-border py-2 ps-4 pe-2">
      <div className="min-w-0 flex-1">
        {dialog ? (
          <SheetTitle className="text-body font-medium text-foreground">
            {notice.title} 원문
          </SheetTitle>
        ) : (
          <p className="text-label font-medium text-foreground">원문</p>
        )}
        {page !== null && <p className="text-caption text-muted-foreground">{page}쪽</p>}
      </div>
      <Button asChild variant="ghost" size="icon">
        <a
          href={documentPdfUrl(notice.docId, page)}
          target="_blank"
          rel="noreferrer"
          aria-label="새 탭에서 원문 열기"
        >
          <ArrowUpRight />
        </a>
      </Button>
      {dialog && (
        <Button variant="ghost" size="icon" aria-label="원문 닫기" onClick={onClose}>
          <XIcon />
        </Button>
      )}
    </div>
  )
}
