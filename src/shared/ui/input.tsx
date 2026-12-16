import * as React from 'react'
import { cn } from '../lib/utils'

// 디자인 시스템 4.2 입력창: 높이 56px 알약, control-border 테두리, placeholder 토큰.
// 포커스 표시는 전역 :focus-visible(4.6)을 쓴다. 오류는 aria-invalid로 테두리를 destructive로 바꾼다.
function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-14 w-full min-w-0 rounded-full border border-control-border bg-background px-4 text-body text-foreground transition-colors placeholder:text-placeholder disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground',
        'file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-label file:font-medium file:text-foreground',
        'aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
