import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../lib/utils'
import { Slot } from 'radix-ui'

// 디자인 시스템 4.1 버튼: 알약 모양(rounded-full), 그림자 없음, 글자는 text-label.
// 포인트 색(brand)은 버튼 면에 쓰지 않는다. 가장 강한 버튼은 검정 default다 (1.2).
// 포커스 표시는 전역 :focus-visible(4.6)을 쓴다.
// 포커스를 남겨야 하는 비활성은 `aria-disabled`로 쓰고, 누를 때 동작은 부르는 쪽에서 막는다.
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-label font-medium whitespace-nowrap no-underline transition-colors ease-out disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-accent',
        outline: 'border border-control-border bg-background text-foreground hover:bg-secondary',
        // `aria-disabled`는 글자색만 흐리게 한다. `opacity`는 포커스 링까지 흐리게 한다.
        ghost: 'hover:bg-accent hover:text-accent-foreground aria-disabled:text-foreground/50',
        // 높이·좌우 여백 없음은 아래 compoundVariants에 둔다. 여기 두면 뒤에 붙는 크기 클래스(h-12 px-4)가 덮어쓴다.
        link: 'rounded-none text-foreground underline underline-offset-2 hover:decoration-2',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
      },
      size: {
        // 원본 button-primary 48px
        default: 'h-12 px-4 has-[>svg]:px-3.5',
        // 원본 button-secondary 40px
        sm: 'h-10 px-5',
        // 원본 button-outline 52px
        lg: 'h-13 px-6',
        // 원본 button-icon-circle 40×40, 아이콘 20px
        icon: "size-10 [&_svg:not([class*='size-'])]:size-5",
      },
    },
    // compoundVariants는 크기 클래스 뒤에 붙어서 크기보다 우선한다 (리뷰 04: 링크 버튼이 48px 높이에 16px 여백이었다).
    compoundVariants: [{ variant: 'link', class: 'h-auto px-0 has-[>svg]:px-0' }],
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : 'button'

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
