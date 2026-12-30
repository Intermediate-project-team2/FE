import { describe, expect, it } from 'vitest'

import type { Citation } from '@/entities/conversation'
import type { DocumentMetadata } from '@/entities/document'

import { formatBudgetShort, previewFacts, previewHint } from './citation-preview'

// phase 23: 출처 미리보기 카드 맨 아래 안내. 누르면 무엇이 열리는지 말한다
describe('previewHint', () => {
  const notice = (page: number | null): Citation => ({
    kind: 'notice',
    number: 1,
    docId: 'R923',
    title: '스마트 가로등 통합관제',
    page,
    quote: null,
  })

  it('공고 출처는 근거 쪽을 말한다', () => {
    expect(previewHint(notice(31))).toBe('누르면 원문 31쪽')
  })

  it('쪽이 없는 공고 출처는 원문만 말한다', () => {
    expect(previewHint(notice(null))).toBe('누르면 원문')
  })

  it('고객사 출처는 PDF가 없어 근거 전체를 말한다', () => {
    const client: Citation = {
      kind: 'client',
      number: 2,
      title: '가람웨어',
      field: 'projects',
      quote: null,
    }
    expect(previewHint(client)).toBe('누르면 근거 전체')
  })
})

// phase 23: 카드의 예산은 줄여 쓴다. 원 단위 전체 금액은 PDF에서 본다
describe('formatBudgetShort', () => {
  it.each([
    [210_000_000, '2.1억 원'],
    [350_000_000, '3.5억 원'],
    [200_000_000, '2억 원'],
    // 15.15억: 부동소수 곱셈이면 15.1로 내려간다. 반올림은 위로
    [1_515_000_000, '15.2억 원'],
    [100_000_000, '1억 원'],
    // 100억 이상은 소수 없이
    [12_000_000_000, '120억 원'],
    [12_345_000_000, '123억 원'],
    [50_000_000, '5,000만 원'],
    [1_234_567, '123만 원'],
    // 만으로 반올림해 1억이 되면 억으로 쓴다
    [99_995_000, '1억 원'],
    [5_000, '5,000원'],
    [0, '0원'],
  ])('%d → %s', (budget, text) => {
    expect(formatBudgetShort(budget)).toBe(text)
  })
})

// phase 23: 카드의 공고 정보 한 줄. 값 없는 칸은 뺀다
describe('previewFacts', () => {
  const metadata = (patch: Partial<DocumentMetadata> = {}): DocumentMetadata => ({
    docId: 'R923',
    projectName: '스마트 가로등 통합관제',
    agency: '가온시청',
    category: '신규구축',
    domain: [],
    techTags: [],
    keywords: [],
    noticeNo: null,
    noticeDate: null,
    budget: 350_000_000,
    vatIncluded: true,
    budgetPage: 12,
    durationText: '계약일로부터 8개월',
    durationDays: 240,
    durationPage: 2,
    deadline: '2027-01-05T17:00:00',
    deadlinePage: 3,
    deadlineSource: '문서',
    ...patch,
  })

  it('발주기관·예산·사업기간·제출마감 순으로, 화면 읽기용 이름과 함께 준다', () => {
    expect(previewFacts(metadata())).toEqual([
      { kind: 'agency', label: '발주기관', text: '가온시청' },
      { kind: 'budget', label: '예산', text: '3.5억 원' },
      { kind: 'duration', label: '사업기간', text: '계약일로부터 8개월' },
      { kind: 'deadline', label: '제출마감', text: '2027년 1월 5일 17:00 마감' },
    ])
  })

  it('값이 없는 칸은 뺀다', () => {
    expect(
      previewFacts(
        metadata({ budget: null, durationText: null, durationDays: null, deadline: null }),
      ),
    ).toEqual([{ kind: 'agency', label: '발주기관', text: '가온시청' }])
  })

  it('발주기관이 비어 있으면 그 칸도 뺀다. 넷 다 없으면 빈 목록이다', () => {
    expect(
      previewFacts(
        metadata({
          agency: '',
          budget: null,
          durationText: null,
          durationDays: null,
          deadline: null,
        }),
      ),
    ).toEqual([])
  })

  it('사업기간은 원문 표현이 먼저고, 없으면 일수다 (phase 17)', () => {
    expect(
      previewFacts(metadata({ durationText: null, durationDays: 240 })).find(
        (fact) => fact.kind === 'duration',
      ),
    ).toEqual({ kind: 'duration', label: '사업기간', text: '240일' })
  })

  it('나라장터에서 가져온 마감은 뒤에 (나라장터)를 붙인다 (phase 18)', () => {
    expect(
      previewFacts(metadata({ deadline: '2027-01-20T10:00:00', deadlineSource: '나라장터' })).find(
        (fact) => fact.kind === 'deadline',
      ),
    ).toEqual({
      kind: 'deadline',
      label: '제출마감',
      text: '2027년 1월 20일 10:00 마감 (나라장터)',
    })
  })

  it('날짜만 있는 마감도 같은 모양이다', () => {
    expect(
      previewFacts(metadata({ deadline: '2027-01-05' })).find((fact) => fact.kind === 'deadline'),
    ).toEqual({ kind: 'deadline', label: '제출마감', text: '2027년 1월 5일 마감' })
  })
})
