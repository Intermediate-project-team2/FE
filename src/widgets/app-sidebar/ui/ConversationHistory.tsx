import { useQuery } from '@tanstack/react-query'

import { ConversationNavLink, conversationListQuery } from '@/entities/conversation'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

/** 사이드바의 대화 기록 목록. 불러오는 중·빈 기록·실패를 각각 보여 준다 (phase 03 "화면과 상태"). */
export function ConversationHistory({ onNavigate }: { onNavigate?: () => void }) {
  const conversations = useQuery(conversationListQuery())

  if (conversations.isPending) {
    return (
      <div className="space-y-2 px-3">
        <p role="status" className="sr-only">
          대화 기록을 불러오는 중
        </p>
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    )
  }

  if (conversations.isError) {
    return (
      <div role="alert" className="space-y-2 px-3">
        <p className="text-caption text-muted-foreground">대화 기록을 불러오지 못했습니다</p>
        <Button
          variant="ghost"
          size="sm"
          className="-ms-3"
          onClick={() => void conversations.refetch()}
        >
          다시 시도
        </Button>
      </div>
    )
  }

  if (conversations.data.threads.length === 0) {
    return <p className="px-3 text-caption text-muted-foreground">아직 질문이 없습니다</p>
  }

  return (
    <ul className="space-y-0.5">
      {conversations.data.threads.map((conversation) => (
        <li key={conversation.id}>
          <ConversationNavLink conversation={conversation} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  )
}
