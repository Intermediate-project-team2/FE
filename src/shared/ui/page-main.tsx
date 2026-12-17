import type * as React from 'react'

import { cn } from '../lib/utils'

/**
 * 화면 본문(`main`): 가운데 최대 768px, 위아래 여백 (design-system 4.8).
 * 앱 틀(RootLayout)이 아니라 페이지가 둔다. 대화 화면은 이 옆에 출처 원문 패널을 둔다 (phase 08).
 */
export function PageMain({ className, ...props }: React.ComponentProps<'main'>) {
  return (
    <main
      className={cn(
        'mx-auto flex w-full max-w-192 min-w-0 flex-1 flex-col px-4 py-12 md:px-10 md:py-20',
        className,
      )}
      {...props}
    />
  )
}
