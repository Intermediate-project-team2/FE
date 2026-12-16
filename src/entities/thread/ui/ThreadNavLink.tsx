import { NavLink } from 'react-router'

import { routes } from '@/shared/config'
import { cn } from '@/shared/lib/utils'

import type { ThreadSummary } from '../model/types'

type ThreadNavLinkProps = {
  thread: ThreadSummary
  /** 누른 뒤 할 일. 모바일 서랍을 닫는 데 쓴다 */
  onNavigate?: () => void
}

/**
 * 사이드바 대화 기록 한 줄 (design-system 4.8). 지금 보고 있는 대화는 틸로 선택 표시하고
 * `aria-current="page"`를 단다 (NavLink가 붙인다).
 */
export function ThreadNavLink({ thread, onNavigate }: ThreadNavLinkProps) {
  return (
    <NavLink
      to={routes.thread(thread.id)}
      onClick={onNavigate}
      title={thread.title}
      className={({ isActive }) =>
        cn(
          'flex h-9 items-center rounded-full px-3 text-label no-underline transition-colors',
          isActive ? 'bg-brand-soft font-medium text-brand' : 'text-foreground hover:bg-accent',
        )
      }
    >
      <span className="truncate">{thread.title}</span>
    </NavLink>
  )
}
