import { describe, expect, it } from 'vitest'

import type { Citation } from '@/entities/conversation'

import { citationLabel, remarkCitations } from './remark-citations'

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
    page: null,
    quote: '원문',
  },
]

const NBSP = '\u00A0'

// 손으로 만든 mdast 트리. 실제 Markdown을 거친 결과는 AnswerMarkdown.test.tsx가 본다.
type Node = { type: string; value?: string; children?: Node[]; [key: string]: unknown }

const text = (value: string): Node => ({ type: 'text', value })
const paragraph = (...children: Node[]): Node => ({ type: 'paragraph', children })
const root = (...children: Node[]): Node => ({ type: 'root', children })

// 링크 주소는 넘긴 함수가 정한다 (phase 08: 패널을 여는 ?source=)
const href = (citation: Citation) => `?source=m_2:${citation.number}`

function run(tree: Node) {
  remarkCitations({ citations, href })(tree)
  return tree
}

const citationLink = (number: number, docId: string, page: number | null, title: string) => ({
  type: 'link',
  url: `?source=m_2:${number}`,
  children: [{ type: 'text', value: String(number) }],
  data: {
    hProperties: {
      dataCitation: number,
      ariaLabel: citationLabel({ kind: 'notice', number, docId, title, page, quote: null }),
    },
  },
})

describe('remarkCitations', () => {
  it('글자 속 [n]을 넘긴 주소의 링크로 바꾸고, 앞 공백은 줄바꿈 없는 공백으로 둔다', () => {
    const tree = run(root(paragraph(text('예산은 3억 5천만 원입니다. [1]'))))

    expect(tree.children?.[0]?.children).toEqual([
      text(`예산은 3억 5천만 원입니다.${NBSP}`),
      citationLink(1, 'R923', 12, '스마트 가로등 통합관제'),
    ])
  })

  it('page가 null인 출처도 링크가 된다', () => {
    const tree = run(root(paragraph(text('유지보수 [2] 끝'))))

    expect(tree.children?.[0]?.children).toEqual([
      text(`유지보수${NBSP}`),
      citationLink(2, 'R931', null, '스마트 가로등 유지보수'),
      text(' 끝'),
    ])
  })

  it('citations에 없는 번호는 글자 그대로 둔다', () => {
    const tree = run(root(paragraph(text('법 제3조 [3]과 [1]'))))

    expect(tree.children?.[0]?.children).toEqual([
      text(`법 제3조 [3]과${NBSP}`),
      citationLink(1, 'R923', 12, '스마트 가로등 통합관제'),
    ])
  })

  it('붙은 [1][2]는 각각 링크가 되고 사이에 줄바꿈 없는 공백을 둔다', () => {
    const tree = run(root(paragraph(text('두 공고[1][2]'))))

    expect(tree.children?.[0]?.children).toEqual([
      text('두 공고'),
      citationLink(1, 'R923', 12, '스마트 가로등 통합관제'),
      text(NBSP),
      citationLink(2, 'R931', null, '스마트 가로등 유지보수'),
    ])
  })

  it('[n] 앞의 줄바꿈·여러 공백도 줄바꿈 없는 공백 하나로 둔다', () => {
    const tree = run(root(paragraph(text('첫 줄\n  [1]'))))

    expect(tree.children?.[0]?.children?.[0]).toEqual(text(`첫 줄${NBSP}`))
  })

  it('인라인 코드와 이미 링크인 글자 안의 [n]은 그대로 둔다', () => {
    const code: Node = { type: 'inlineCode', value: 'arr[1]' }
    const link: Node = { type: 'link', url: 'https://example.com', children: [text('참고 [1]')] }
    const tree = run(root(paragraph(code, link)))

    expect(tree.children?.[0]?.children).toEqual([
      { type: 'inlineCode', value: 'arr[1]' },
      { type: 'link', url: 'https://example.com', children: [text('참고 [1]')] },
    ])
  })

  it('표 칸과 목록 안의 [n]도 바꾼다', () => {
    const cell: Node = { type: 'tableCell', children: [text('3억 5천만 원 [1]')] }
    const table: Node = { type: 'table', children: [{ type: 'tableRow', children: [cell] }] }
    const item: Node = { type: 'listItem', children: [paragraph(text('암호화 [2]'))] }
    const list: Node = { type: 'list', children: [item] }
    run(root(table, list))

    expect(cell.children?.[1]).toEqual(citationLink(1, 'R923', 12, '스마트 가로등 통합관제'))
    expect(item.children?.[0]?.children?.[1]).toEqual(
      citationLink(2, 'R931', null, '스마트 가로등 유지보수'),
    )
  })

  it('앞에 0이 붙은 [01]은 출처 번호가 아니다 (리뷰 07)', () => {
    const tree = run(root(paragraph(text('항목 [01] [1]'))))

    expect(tree.children?.[0]?.children).toEqual([
      text(`항목 [01]${NBSP}`),
      citationLink(1, 'R923', 12, '스마트 가로등 통합관제'),
    ])
  })

  it('citations가 비면 트리를 바꾸지 않는다', () => {
    const tree = root(paragraph(text('[1]')))
    remarkCitations({ citations: [], href })(tree)

    expect(tree).toEqual(root(paragraph(text('[1]'))))
  })
})

describe('citationLabel', () => {
  // phase 08: 새 탭이 아니라 패널에서 열리므로 ", 새 탭"을 읽지 않는다
  it('낭독기 이름: 번호, 사업명, 쪽', () => {
    expect(citationLabel(citations[0]!)).toBe('출처 1: 스마트 가로등 통합관제 12쪽')
  })

  it('page가 null이면 쪽을 말하지 않는다', () => {
    expect(citationLabel(citations[1]!)).toBe('출처 2: 스마트 가로등 유지보수')
  })

  // BE #48: 고객사 출처는 쪽 대신 근거 종류를 말한다
  it('고객사 출처: 번호, 고객사 이름, 근거 종류', () => {
    expect(
      citationLabel({
        kind: 'client',
        number: 3,
        title: '가람웨어',
        field: 'projects',
        quote: 'q',
      }),
    ).toBe('출처 3: 가람웨어 고객사 실적')
  })
})
