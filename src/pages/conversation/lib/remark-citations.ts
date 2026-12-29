import type { Citation } from '@/entities/conversation'

import { citationDetail } from './citation-source'

/** 이 플러그인이 보는 mdast의 일부. `@types/mdast`를 따로 들이지 않으려고 필요한 만큼만 적는다 */
type MdNode = { type: string; value?: string; children?: MdNode[]; [key: string]: unknown }

/** 1부터 세는 번호. `[01]`처럼 0으로 시작하면 출처 번호가 아니다 */
const CITATION = /\[([1-9]\d*)\]/g
const TRAILING_SPACE = /\s+$/
/** 알약이 혼자 다음 줄로 넘어가지 않게 앞 공백을 이것으로 바꾼다 (phase 07 스케치) */
const NBSP = '\u00A0'

/**
 * 출처 번호 알약의 낭독기 이름. 보이는 글자는 번호뿐이라 사업명·쪽을 이름에 넣는다.
 * 고객사 출처는 고객사 이름과 근거 종류다(phase 21): "출처 1: 가람웨어 고객사 실적".
 */
export function citationLabel(citation: Citation) {
  const detail = citationDetail(citation)
  return `출처 ${citation.number}: ${citation.title}${detail === null ? '' : ` ${detail}`}`
}

type RemarkCitationsOptions = {
  citations: Citation[]
  /** 출처 링크 주소. 대화 화면은 패널을 여는 `?source=`를 준다 (phase 08) */
  href: (citation: Citation) => string
}

/**
 * 답 본문의 `[n]`을 출처 링크로 바꾸는 remark 플러그인 (계약 v2 6번: `[n]`은 `citations[].number`와 짝).
 * - `citations`에 있는 번호만 바꾼다. 없는 번호는 글자 그대로 둔다.
 * - 글자(text)만 본다. 인라인 코드는 text가 아니라서 그대로고, 이미 링크인 글자 안도 건너뛴다.
 * - 링크에는 `data-citation`과 낭독기 이름을 붙인다. 알약 모양은 AnswerMarkdown이 `data-citation`을 보고 그린다.
 */
export function remarkCitations({ citations, href }: RemarkCitationsOptions) {
  const byNumber = new Map(citations.map((citation) => [citation.number, citation]))

  function link(citation: Citation): MdNode {
    return {
      type: 'link',
      url: href(citation),
      children: [{ type: 'text', value: String(citation.number) }],
      data: {
        hProperties: { dataCitation: citation.number, ariaLabel: citationLabel(citation) },
      },
    }
  }

  function split(node: MdNode): MdNode[] {
    const value = node.value ?? ''
    const parts: MdNode[] = []
    let rest = 0
    for (const match of value.matchAll(CITATION)) {
      const citation = byNumber.get(Number(match[1]))
      if (citation === undefined) continue
      const before = value.slice(rest, match.index)
      if (before !== '') parts.push({ type: 'text', value: before.replace(TRAILING_SPACE, NBSP) })
      else if (parts.at(-1)?.type === 'link') parts.push({ type: 'text', value: NBSP })
      parts.push(link(citation))
      rest = match.index + match[0].length
    }
    if (rest === 0) return [node]
    if (rest < value.length) parts.push({ type: 'text', value: value.slice(rest) })
    return parts
  }

  function visit(node: MdNode) {
    if (node.children === undefined || node.type === 'link' || node.type === 'linkReference') return
    node.children = node.children.flatMap((child) => {
      if (child.type === 'text') return split(child)
      visit(child)
      return [child]
    })
  }

  return (tree: object) => {
    if (byNumber.size > 0) visit(tree as MdNode)
  }
}
