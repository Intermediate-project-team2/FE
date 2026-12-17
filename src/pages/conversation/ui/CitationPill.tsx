import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/utils'

type CitationPillProps = Omit<ComponentProps<'span'>, 'children'> & { number: number }

/**
 * 출처 번호 알약 (design-system 4.8). 틸은 AI가 만든 것 표시라(1.2) AI 답의 출처 번호에 쓴다.
 * `inline-flex`가 아니라 `inline`이다. `inline-flex`면 앞이 줄바꿈 없는 공백이어도 알약 앞에서 줄이 바뀐다
 * (phase 07 스케치). 링크 안에 두면 링크(`group`)에 마우스를 올렸을 때와, 그 출처가 패널에 열려 있을 때
 * (`aria-current`, phase 08) 색이 뒤집힌다.
 */
export function CitationPill({ number, className, ...props }: CitationPillProps) {
  return (
    <span
      {...props}
      className={cn(
        'rounded-full bg-brand-soft px-1.5 py-0.5 text-caption font-medium text-brand transition-colors group-hover:bg-brand group-hover:text-brand-foreground group-aria-[current=true]:bg-brand group-aria-[current=true]:text-brand-foreground',
        className,
      )}
    >
      {number}
    </span>
  )
}
