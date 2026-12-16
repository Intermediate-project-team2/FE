import { describe, expect, it } from 'vitest'

import { cn } from './utils'

// 글자 스타일 토큰(text-label 등, src/app/styles/index.css)은 크기다. tailwind-merge 규칙은 모르는 text-* 를
// 색으로 봐서, 색 클래스와 같이 쓰면 앞의 것을 지운다 (리뷰 02 발견 사항).
describe('cn', () => {
  it.each(['display', 'h1', 'h2', 'h3', 'body-lg', 'body', 'label', 'caption'])(
    'text-%s(크기)와 글자 색을 함께 두면 둘 다 남는다',
    (token) => {
      expect(cn(`text-${token}`, 'text-primary-foreground').split(' ')).toEqual([
        `text-${token}`,
        'text-primary-foreground',
      ])
    },
  )

  it('글자 크기 토큰끼리는 뒤의 것만 남는다', () => {
    expect(cn('text-body', 'text-label')).toBe('text-label')
  })

  it('shadow-float(그림자)와 다른 그림자는 뒤의 것만 남는다', () => {
    expect(cn('shadow-float', 'shadow-none')).toBe('shadow-none')
  })

  it('기본 동작(같은 종류는 뒤의 것)은 그대로다', () => {
    expect(cn('rounded-full', 'rounded-none')).toBe('rounded-none')
    expect(cn('text-foreground', 'text-destructive')).toBe('text-destructive')
  })
})
