import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'

import { conversationQuery } from '@/entities/conversation'
import { routes } from '@/shared/config'
import { useDocumentTitle } from '@/shared/lib/dom'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { Skeleton } from '@/shared/ui/skeleton'

/**
 * 대화 화면. phase 03에서는 질문(대화 제목)만 보여 주는 자리다.
 * 에이전트 단계, 출처, 답변은 phase 04에서 채운다.
 */
export function ThreadPage() {
  const { threadId = '' } = useParams()
  const thread = useQuery(conversationQuery(threadId))
  useDocumentTitle(thread.data?.title)

  if (thread.isPending) {
    return (
      <div className="space-y-4">
        <p role="status" className="sr-only">
          대화를 불러오는 중
        </p>
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    )
  }

  if (thread.isError) {
    return (
      <ErrorState
        error={thread.error}
        titles={{ notFound: '대화를 찾을 수 없습니다', failed: '대화를 불러오지 못했습니다' }}
        onRetry={() => void thread.refetch()}
        action={
          <Button asChild variant="link">
            <Link to={routes.home}>새 질문</Link>
          </Button>
        }
      />
    )
  }

  return (
    <article className="space-y-4">
      <h1 className="font-display text-h1 font-semibold">{thread.data.title}</h1>
      <p className="text-body text-muted-foreground">답변 화면은 다음 단계에서 만듭니다.</p>
    </article>
  )
}
