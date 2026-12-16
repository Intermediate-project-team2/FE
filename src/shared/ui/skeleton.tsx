import type * as React from 'react'

import { cn } from '../lib/utils'

/**
 * 불러오는 중 뼈대 (design-system 4.6). 낭독기에는 감추고(`aria-hidden`), 따로 `role="status"` 문장을 둔다.
 * 움직임 줄이기 설정이면 깜빡이지 않는다.
 */
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('rounded-md bg-skeleton motion-safe:animate-pulse', className)}
      {...props}
    />
  )
}

export { Skeleton }
