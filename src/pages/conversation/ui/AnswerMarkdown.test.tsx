import type { ComponentProps, ReactElement } from 'react'
import { render as renderDom, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'

import type { Citation } from '@/entities/conversation'

import { AnswerMarkdown as Answer } from './AnswerMarkdown'

const citations: Citation[] = [
  {
    kind: 'notice',
    number: 1,
    docId: 'R923',
    title: '스마트 가로등 통합관제',
    page: 12,
    quote: null,
  },
  {
    kind: 'notice',
    number: 2,
    docId: 'R931',
    title: '스마트 가로등 유지보수',
    page: 8,
    quote: null,
  },
]

/** 출처 링크는 대화 주소의 ?source= 로 가는 앱 안 링크라 라우터 안에서 그린다 (phase 08) */
function render(ui: ReactElement, path = '/conversations/c_1') {
  const router = createMemoryRouter([{ path: '/conversations/:id', element: ui }], {
    initialEntries: [path],
  })
  return renderDom(<RouterProvider router={router} />)
}

/** 이 테스트의 답 id는 m_2 */
function AnswerMarkdown(props: Omit<ComponentProps<typeof Answer>, 'messageId'>) {
  return <Answer messageId="m_2" {...props} />
}

const sourceOf = (link: HTMLElement) =>
  new URL(link.getAttribute('href') ?? '', window.location.origin).searchParams.get('source')

// 계약 v2 6번: content는 Markdown(표 포함)이고 [n]은 citations[].number와 짝이다.
describe('AnswerMarkdown', () => {
  it('GFM 표를 table로 그린다 (계약 Case 3)', () => {
    render(
      <AnswerMarkdown
        content={'비교입니다.\n\n| 공고 | 예산 |\n| --- | --- |\n| 통합관제 | 3억 5천만 원 [1] |'}
        citations={citations}
      />,
    )

    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: '공고' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '통합관제' })).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' }),
    ).toBeInTheDocument()
  })

  it('본문의 [n]은 이 대화 주소에 ?source=를 붙여 패널을 여는 번호 알약이다 (phase 08)', () => {
    render(<AnswerMarkdown content="예산은 3억 5천만 원입니다. [1]" citations={citations} />)
    const pill = screen.getByRole('link', { name: '출처 1: 스마트 가로등 통합관제 12쪽' })

    expect(new URL(pill.getAttribute('href')!, window.location.origin).pathname).toBe(
      '/conversations/c_1',
    )
    expect(sourceOf(pill)).toBe('m_2:1')
    expect(pill).not.toHaveAttribute('target')
    expect(pill).not.toHaveAttribute('aria-current')
    expect(pill).toHaveTextContent(/^1$/)
    // 알약 앞은 줄바꿈 없는 공백이다 (알약만 다음 줄로 넘어가지 않게)
    expect(pill.previousSibling?.textContent).toBe('예산은 3억 5천만 원입니다.\u00A0')
  })

  it('패널에 열린 출처의 알약만 aria-current다 (phase 08)', () => {
    render(
      <AnswerMarkdown content="예산 [1], 유지보수 [2]" citations={citations} />,
      '/conversations/c_1?source=m_2%3A2',
    )

    expect(screen.getByRole('link', { name: /^출처 1:/ })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: /^출처 2:/ })).toHaveAttribute('aria-current', 'true')
  })

  it('다른 답의 같은 번호가 열려 있으면 aria-current가 아니다', () => {
    render(
      <AnswerMarkdown content="예산 [1]" citations={citations} />,
      '/conversations/c_1?source=m_9%3A1',
    )

    expect(screen.getByRole('link', { name: /^출처 1:/ })).not.toHaveAttribute('aria-current')
  })

  it('없는 번호와 인라인 코드 속 [n]은 글자 그대로다', () => {
    render(<AnswerMarkdown content={'법 제3조 [3], `arr[1]`'} citations={citations} />)

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText(/법 제3조 \[3\]/)).toBeInTheDocument()
    expect(screen.getByText('arr[1]').tagName).toBe('CODE')
  })

  it('raw HTML은 요소로 그리지 않는다', () => {
    const { container } = render(
      <AnswerMarkdown
        content={'<img src=x onerror="alert(1)">\n\n<script>alert(1)</script>\n\n안녕 <b>굵게</b>'}
        citations={[]}
      />,
    )

    expect(container.querySelector('img, script, b, [onerror]')).toBeNull()
  })

  it('javascript: 링크는 주소를 빼고, 보통 링크는 새 탭으로 연다', () => {
    const { container } = render(
      <AnswerMarkdown
        content={'[위험](javascript:alert(1)) [공고](https://example.com/a)'}
        citations={[]}
      />,
    )

    expect(container.querySelector('[href^="javascript"]')).toBeNull()
    const link = screen.getByRole('link', { name: '공고, 새 탭' })
    expect(link).toHaveAttribute('href', 'https://example.com/a')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
  })

  it('제목은 h2·h3까지로 낮춘다 (페이지 h1과 겹치지 않게)', () => {
    render(
      <AnswerMarkdown
        content={'# 큰 제목\n\n## 중간\n\n### 작은\n\n#### 더 작은'}
        citations={[]}
      />,
    )

    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: '큰 제목' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: '중간' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: '작은' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: '더 작은' })).toBeInTheDocument()
  })

  it('목록은 list로 그린다 (계약 Case 1)', () => {
    render(<AnswerMarkdown content={'- 암호화 [1]\n- 2단계 인증 [2]'} citations={citations} />)

    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getAllByRole('link')).toHaveLength(2)
  })

  // 리뷰 07: 답에 섞인 이미지 주소로 화면이 외부에 요청을 보내지 않게 한다 (계약에 이미지가 없다)
  it('이미지는 불러오지 않고 대체 글자만 보인다', () => {
    const { container } = render(
      <AnswerMarkdown content={'![현장 사진](https://example.com/a.png?q=1)'} citations={[]} />,
    )

    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('현장 사진')).toBeInTheDocument()
  })

  // 리뷰 07: GFM 각주. 숨김 제목(sr-only)이 그대로 숨고 한국어이며, 같은 쪽 안 링크는 새 탭이 아니다
  it('각주의 제목은 숨겨진 "각주"이고, 각주 링크는 같은 탭에서 옮긴다', () => {
    render(<AnswerMarkdown content={'본문[^a]\n\n[^a]: 각주 내용'} citations={[]} />)

    expect(screen.queryByText('Footnotes')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: '각주' })).toHaveClass('sr-only')
    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('href')).toMatch(/^#/)
      expect(link).not.toHaveAttribute('target')
    }
  })
})
