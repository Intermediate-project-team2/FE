import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Button } from './button'

const classesOf = (element: HTMLElement) => element.className.split(' ')

describe('Button link 변형', () => {
  // 링크 버튼은 글자만 있는 버튼이라 높이·좌우 여백이 없어야 한다. 크기 클래스(h-12 px-4)가
  // 변형 클래스(h-auto px-0)를 덮어써서 "질문 전체 보기"가 말풍선 끝에서 밀려 있었다 (리뷰 04).
  it.each(['default', 'sm', 'lg'] as const)('크기 %s여도 높이·좌우 여백이 없다', (size) => {
    render(
      <Button variant="link" size={size}>
        질문 전체 보기
      </Button>,
    )
    const classes = classesOf(screen.getByRole('button'))

    expect(classes).toEqual(expect.arrayContaining(['h-auto', 'px-0']))
    expect(classes).not.toEqual(expect.arrayContaining(['h-12']))
    for (const cls of ['h-10', 'h-12', 'h-13', 'px-4', 'px-5', 'px-6']) {
      expect(classes).not.toContain(cls)
    }
  })

  it('다른 변형은 크기대로 높이·여백을 가진다', () => {
    render(<Button variant="outline">원문 보기</Button>)
    expect(classesOf(screen.getByRole('button'))).toEqual(expect.arrayContaining(['h-12', 'px-4']))
  })
})
