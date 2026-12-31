import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { usePdfDocument } from '@/shared/lib/pdf'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { PdfError, PdfPageView } from '@/shared/ui/pdf-page-view'
import { Skeleton } from '@/shared/ui/skeleton'

import { documentRawQuery } from '../api/document-queries'

type DocumentPdfProps = {
  docId: string
  /** 사업명. 쪽 그림 이름이 "{사업명} 원문 N쪽"이다 */
  title: string
  /** 근거 쪽. null이면 첫 쪽 */
  page: number | null
  /** 근거 쪽에서 찾아 칠할 글(출처의 quote). null이면 칠하지 않는다 */
  highlight: string | null
}

/** 사용자가 넘긴 쪽. 어느 근거에서 넘겼는지 함께 둬서, 근거가 바뀌면 렌더 중에 근거 쪽으로 돌아간다 */
type Moved = { from: number | null; highlight: string | null; to: number }

/**
 * 공고 원문 PDF 보기 (phase 08, 26). PDF를 받아 pdf.js로 근거 쪽을 그리고, 근거 쪽에서 quote를 찾아 형광을 얹는다.
 * 아래 쪽 넘기기로 앞뒤 쪽을 볼 수 있고 형광은 근거 쪽에만 있다. 받는 중이면 뼈대, 받지 못하면 `ErrorState`,
 * PDF를 열지 못하면 `PdfError`다. 크기는 감싸는 쪽이 정하고, 쪽은 그 폭에 맞춰 그리며 넘치면 세로로 스크롤한다.
 */
export function DocumentPdf({ docId, title, page, highlight }: DocumentPdfProps) {
  const pdf = useQuery(documentRawQuery(docId))
  const opened = usePdfDocument(pdf.data)
  const [moved, setMoved] = useState<Moved | null>(null)

  if (pdf.isError) {
    return (
      <div className="p-4">
        <ErrorState
          error={pdf.error}
          titles={{ notFound: '원문을 찾을 수 없습니다', failed: '원문을 불러오지 못했습니다' }}
          onRetry={() => void pdf.refetch()}
        />
      </div>
    )
  }
  if (opened.status === 'error') {
    return (
      <div className="p-4">
        <PdfError />
      </div>
    )
  }
  if (opened.status === 'loading') {
    return (
      <div className="space-y-3 p-4">
        <p role="status" className="sr-only">
          원문을 불러오는 중입니다
        </p>
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    )
  }

  const { doc } = opened
  const cited = Math.min(Math.max(page ?? 1, 1), doc.pageCount)
  const current =
    moved !== null && moved.from === page && moved.highlight === highlight ? moved.to : cited
  const go = (to: number) => setMoved({ from: page, highlight, to })

  return (
    <div className="flex size-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto bg-muted">
        <PdfPageView
          doc={doc}
          pageNumber={current}
          highlight={current === cited ? highlight : null}
          label={`${title} 원문 ${current}쪽`}
        />
      </div>
      {/* 끝 쪽에서는 누를 수 없다. `disabled`면 누르던 버튼의 포커스가 사라져서 `aria-disabled`로 둔다 (4.1) */}
      <nav
        aria-label="쪽 넘기기"
        className="flex items-center justify-center gap-3 border-t border-border px-4 py-2"
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label="이전 쪽"
          aria-disabled={current <= 1}
          onClick={() => current > 1 && go(current - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <span aria-live="polite" className="text-caption text-muted-foreground tabular-nums">
          {current} / {doc.pageCount}
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="다음 쪽"
          aria-disabled={current >= doc.pageCount}
          onClick={() => current < doc.pageCount && go(current + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </nav>
    </div>
  )
}
