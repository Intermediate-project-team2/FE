import type { ReactElement } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Banknote, CalendarRange, Clock, Landmark, type LucideIcon } from 'lucide-react'

import type { Citation } from '@/entities/conversation'
import { documentMetadataQuery } from '@/entities/document'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/shared/ui/hover-card'
import { Skeleton } from '@/shared/ui/skeleton'

import { citationDetail } from '../lib/citation-source'
import { previewFacts, previewHint, type PreviewFact } from '../lib/citation-preview'

/** 마우스를 올리고 카드가 뜰 때까지(ms). 지나가는 마우스에는 뜨지 않게 하되 기다린다고 느끼지 않을 만큼 */
const OPEN_DELAY = 400
const CLOSE_DELAY = 150

/**
 * 출처 미리보기 카드 (phase 23, design-system 4.8). 답 아래 배지와 본문 번호 알약을 감싼다.
 * 마우스를 올리거나 키보드로 포커스하면 제목·쪽, quote, 공고 정보 한 줄, 누르면 열리는 곳을 보인다.
 * 터치에서는 뜨지 않고 누르면 바로 패널이 근거로 열린다(Radix HoverCard).
 * 카드 안에는 누를 것이 없다. 포커스를 가져가지 않고, 같은 quote는 누르면 패널에 있다.
 * 공고 정보는 카드가 열릴 때 받는다(카드가 닫혀 있으면 내용을 그리지 않는다).
 */
export function CitationPreview({
  citation,
  children,
}: {
  citation: Citation
  /** 출처 링크(`SourceLink`). 카드를 여는 곳이 된다 */
  children: ReactElement
}) {
  const detail = citationDetail(citation)
  return (
    <HoverCard openDelay={OPEN_DELAY} closeDelay={CLOSE_DELAY}>
      {/* 포커스로는 키보드로 왔을 때(`:focus-visible`)만 연다. 마우스로 패널을 닫으면 포커스가 이 링크로 돌아오는데(phase 08),
          그때 카드가 저절로 뜨지 않게 한다(리뷰 23). 막으면 Radix의 열기(onFocus)를 건너뛴다 */}
      <HoverCardTrigger
        asChild
        onFocus={(event) => {
          if (!event.currentTarget.matches(':focus-visible')) event.preventDefault()
        }}
      >
        {children}
      </HoverCardTrigger>
      <HoverCardContent
        side="top"
        align="start"
        sideOffset={6}
        collisionPadding={16}
        className="w-80 max-w-[calc(100vw-2rem)] space-y-3"
      >
        <p className="line-clamp-2 text-caption font-medium break-words">
          {citation.title}
          {detail !== null && <span className="text-muted-foreground"> · {detail}</span>}
        </p>
        {citation.quote !== null && (
          <p className="line-clamp-4 text-caption break-words text-muted-foreground">
            “{citation.quote}”
          </p>
        )}
        {citation.kind === 'notice' && <NoticeFacts docId={citation.docId} />}
        <p className="text-right text-label text-muted-foreground">{previewHint(citation)}</p>
      </HoverCardContent>
    </HoverCard>
  )
}

const FACT_ICONS: Record<PreviewFact['kind'], LucideIcon> = {
  agency: Landmark,
  budget: Banknote,
  duration: CalendarRange,
  deadline: Clock,
}

/** 공고 정보 한 줄: 아이콘 + 값을 늘어놓고 넘치면 다음 줄로. 값이 없는 칸은 없다 (phase 23) */
function NoticeFacts({ docId }: { docId: string }) {
  const metadata = useQuery(documentMetadataQuery(docId))

  if (metadata.isError) {
    return <p className="text-label text-muted-foreground">공고 정보를 불러오지 못했습니다</p>
  }
  if (metadata.data === undefined) return <Skeleton className="h-4 w-2/3" />

  const facts = previewFacts(metadata.data)
  if (facts.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-label">
      {facts.map((fact) => {
        const Icon = FACT_ICONS[fact.kind]
        return (
          <li key={fact.kind} className="flex min-w-0 items-center gap-1">
            <Icon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="sr-only">{fact.label}</span>{' '}
            <span className="min-w-0 break-words">{fact.text}</span>
          </li>
        )
      })}
    </ul>
  )
}
