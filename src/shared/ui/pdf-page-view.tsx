import { useEffect, useMemo, useRef, useState } from 'react'

import { useElementWidth } from '../lib/dom'
import {
  findTextRanges,
  textRects,
  usePdfPage,
  type PdfDocument,
  type PdfPage,
  type PdfTextItem,
} from '../lib/pdf'
import { Skeleton } from './skeleton'

/** PDF를 그리지 못했을 때의 안내 (4.5 알림 모양). pdf.js 오류는 API 오류가 아니라 `ErrorState` 문구가 맞지 않는다 */
export function PdfError() {
  return (
    <div role="alert" className="space-y-1 rounded-lg bg-muted p-6">
      <p className="font-medium text-destructive">원문을 표시하지 못했습니다</p>
      <p className="text-body text-muted-foreground">새 탭에서 원문을 열어 보세요.</p>
    </div>
  )
}

type PdfPageViewProps = {
  doc: PdfDocument
  pageNumber: number
  /** 이 쪽에서 찾아 칠할 글. null이면 칠하지 않는다 */
  highlight: string | null
  /** 쪽 그림의 이름. 예: "스마트 가로등 통합관제 원문 12쪽" */
  label: string
}

/**
 * PDF 한 쪽을 감싸는 폭에 맞춰 canvas에 그리고, `highlight` 글을 찾아 그 위에 형광을 얹는다 (phase 26, 4.8).
 * 형광이 있으면 처음 형광으로 스크롤한다. 쪽은 그림(`role="img"`) 하나로 읽힌다.
 */
export function PdfPageView({ doc, pageNumber, highlight, label }: PdfPageViewProps) {
  const state = usePdfPage(doc, pageNumber)
  const [ref, width] = useElementWidth()
  // 그리다 실패한 쪽. 쪽이 바뀌면 렌더 중에 지운 것으로 본다
  const [failed, setFailed] = useState<{ doc: PdfDocument; pageNumber: number } | null>(null)
  const renderFailed = failed !== null && failed.doc === doc && failed.pageNumber === pageNumber

  return (
    <div ref={ref} className="w-full">
      {state.status === 'error' || renderFailed ? (
        <PdfError />
      ) : (
        // 쪽 그림은 받는 중에도 같은 요소라, 쪽을 받으면 그 안만 바뀐다
        <div role="img" aria-label={label} aria-busy={state.status === 'loading'}>
          {state.status === 'loading' ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : (
            <RenderedPage
              // 쪽마다 새로 그려 앞 쪽의 그림·스크롤을 남기지 않는다
              key={pageNumber}
              page={state.page}
              items={state.items}
              // 폭을 아직 못 쟀으면(첫 그림 전) 원래 크기로 그린다
              scale={width === undefined || width === 0 ? 1 : width / state.page.width}
              highlight={highlight}
              onFail={() => setFailed({ doc, pageNumber })}
            />
          )}
        </div>
      )}
    </div>
  )
}

type RenderedPageProps = {
  page: PdfPage
  items: PdfTextItem[]
  scale: number
  highlight: string | null
  onFail: () => void
}

function RenderedPage({ page, items, scale, highlight, onFail }: RenderedPageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const firstMarkRef = useRef<HTMLSpanElement>(null)
  // 부모가 렌더마다 새 함수를 넘겨도 다시 그리지 않도록 최신 것을 ref로 둔다
  const onFailRef = useRef(onFail)
  useEffect(() => {
    onFailRef.current = onFail
  })

  // 글자 위치는 배율 1의 PDF 좌표라 배율이 바뀌어도 다시 찾지 않는다
  const rects = useMemo(
    () => (highlight === null ? [] : textRects(items, findTextRanges(items, highlight))),
    [items, highlight],
  )
  const hasMarks = rects.length > 0

  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas === null) return
    const task = page.render(canvas, scale, window.devicePixelRatio || 1)
    task.done.catch(() => onFailRef.current())
    return () => task.cancel()
  }, [page, scale])

  useEffect(() => {
    if (hasMarks) firstMarkRef.current?.scrollIntoView?.({ block: 'center', inline: 'nearest' })
  }, [hasMarks])

  return (
    <div
      className="relative bg-background"
      style={{ width: page.width * scale, height: page.height * scale }}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="block" />
      {rects.map((rect, i) => {
        const view = page.toView(rect, scale)
        return (
          <span
            key={i}
            ref={i === 0 ? firstMarkRef : undefined}
            data-slot="pdf-highlight"
            aria-hidden="true"
            className="pointer-events-none absolute rounded-xs bg-brand/30 mix-blend-multiply dark:bg-brand/60"
            style={{ left: view.left, top: view.top, width: view.width, height: view.height }}
          />
        )
      })}
    </div>
  )
}
