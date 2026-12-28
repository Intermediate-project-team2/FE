import { NavLink } from 'react-router'

import { routes } from '@/shared/config'
import { shortTitle } from '@/shared/lib/text'
import { cn } from '@/shared/lib/utils'

import type { ConversationSummary } from '../model/types'

type ConversationNavLinkProps = {
  conversation: ConversationSummary
  /** 누른 뒤 할 일. 모바일 서랍을 닫는 데 쓴다 */
  onNavigate?: () => void
}

/**
 * 사이드바 대화 기록 한 줄 (design-system 4.8). 지금 보고 있는 대화는 틸로 선택 표시하고
 * `aria-current="page"`를 단다 (NavLink가 붙인다).
 * 제목은 첫 질문 전체라(계약 8번, 최대 4000자) 탭 제목처럼 한 줄 30자 + "…"로 줄인다 (phase 20).
 * 폭이 좁으면 그 전에 CSS 말줄임이 자른다.
 */
export function ConversationNavLink({ conversation, onNavigate }: ConversationNavLinkProps) {
  const title = shortTitle(conversation.title)
  return (
    <NavLink
      to={routes.conversation(conversation.conversationId)}
      onClick={onNavigate}
      title={title}
      className={({ isActive }) =>
        cn(
          'flex h-9 items-center rounded-full px-3 text-label no-underline transition-colors',
          isActive ? 'bg-brand-soft font-medium text-brand' : 'text-foreground hover:bg-accent',
        )
      }
    >
      <span className="truncate">{title}</span>
    </NavLink>
  )
}
