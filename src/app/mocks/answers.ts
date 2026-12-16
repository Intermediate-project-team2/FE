// 목 답변. BE 계약 v2(docs/API.md 6번)의 예시를 질문 낱말로 골라 돌려준다. Case 번호는 계약 문서의 번호다.
// phase 07(답변 렌더링)의 견본도 된다: 목록·번호 목록·표·인용·쪽 없는 출처·clarification(선택지 있음·없음)·abstain이 다 있다.
import type { MessageDto } from '@/entities/conversation'

type Answer = Omit<MessageDto, 'message_id' | 'created_at' | 'role'>

const R023 = { doc_id: 'R023', title: '스마트 가로등 통합관제' }
const R031 = { doc_id: 'R031', title: '스마트 가로등 유지보수' }

/** 진행 문구 (계약 v2 6번 step 7종 중 일부). 순서는 정해져 있지 않다 */
export const STATUS_STEPS = [
  { step: 'analyze', message: '질문을 분석하는 중입니다' },
  { step: 'find', message: '공고를 찾는 중입니다' },
  { step: 'search', message: '공고 본문을 검색하는 중입니다' },
  { step: 'answer', message: '답변을 작성하는 중입니다' },
  { step: 'verify', message: '출처를 확인하는 중입니다' },
]

const ANSWERS: { when: RegExp; answer: Answer }[] = [
  {
    // Case 5: 조건에 맞는 공고 목록 (번호 목록, page null). "…마감하는 … 보여줘"라 마감(Case 9)보다 먼저 본다
    when: /보여줘/,
    answer: {
      type: 'answer',
      content:
        '조건에 맞는 공고는 2건입니다.\n\n1. 스마트 가로등 통합관제 (1월 5일 마감) [1]\n2. 스마트 가로등 유지보수 (1월 7일 마감) [2]',
      citations: [
        { number: 1, ...R023, page: null, quote: null },
        { number: 2, ...R031, page: null, quote: null },
      ],
      options: [],
    },
  },
  {
    // Case 4: 여러 공고 비교 (표)
    when: /비교/,
    answer: {
      type: 'answer',
      content:
        '유지보수 사업의 예산이 1억 3천만 원 더 많습니다.\n\n| 공고 | 예산 |\n| --- | --- |\n| 스마트 가로등 통합관제 | 3억 5천만 원 [1] |\n| 스마트 가로등 유지보수 | 4억 8천만 원 [2] |',
      citations: [
        { number: 1, ...R023, page: 12, quote: null },
        { number: 2, ...R031, page: 8, quote: null },
      ],
      options: [],
    },
  },
  {
    // Case 3: summary 기반 답변
    when: /예산/,
    answer: {
      type: 'answer',
      content: '예산은 3억 5천만 원입니다. [1]',
      citations: [{ number: 1, ...R023, page: 12, quote: null }],
      options: [],
    },
  },
  {
    // Case 2: 본문 검색 답변 (목록, 원문 인용)
    when: /보안|요구사항/,
    answer: {
      type: 'answer',
      content:
        '보안 요구사항은 다음과 같습니다.\n\n- 개인정보는 암호화해 저장해야 합니다. [1]\n- 관리자 접속에는 2단계 인증을 적용해야 합니다. [2]',
      citations: [
        {
          number: 1,
          ...R023,
          page: 31,
          quote: '개인정보는 안전한 알고리즘으로 암호화하여 저장하여야 한다.',
        },
        { number: 2, ...R023, page: 32, quote: '관리자 계정은 2단계 인증을 적용하여야 한다.' },
      ],
      options: [],
    },
  },
  {
    // Case 7: 계산이 들어간 답변. clarification(Case 9)의 선택지 "R023: …"를 그대로 보냈을 때
    when: /^R0\d\d:/,
    answer: {
      type: 'answer',
      content: '제출 마감은 2027년 1월 5일 17시이고, 오늘부터 17일 남았습니다. [1]',
      citations: [{ number: 1, ...R023, page: 3, quote: null }],
      options: [],
    },
  },
  {
    // Case 9: 선택지가 있는 clarification
    when: /마감/,
    answer: {
      type: 'clarification',
      content: '어느 공고를 말씀하시는 건가요?',
      citations: [],
      options: ['R023: 스마트 가로등 통합관제', 'R031: 스마트 가로등 유지보수'],
    },
  },
  {
    // Case 10: 선택지가 없는 clarification
    when: /요약/,
    answer: {
      type: 'clarification',
      content: '어느 공고를 요약할까요? 기관명이나 사업명을 알려 주세요.',
      citations: [],
      options: [],
    },
  },
  {
    // Case 11: 관련 내용 없음
    when: /낙찰/,
    answer: {
      type: 'abstain',
      content: '공고 문서에서 관련 내용을 찾지 못했습니다.',
      citations: [],
      options: [],
    },
  },
]

/** Case 8: 출처가 필요 없는 답변 (맞는 예시가 없을 때) */
const FALLBACK: Answer = {
  type: 'answer',
  content:
    '목 API의 견본 답변입니다. 예산, 보안, 비교, 보여줘, 마감, 요약, 낙찰 같은 낱말로 물어보면 계약 문서의 예시 답이 나옵니다.',
  citations: [],
  options: [],
}

export function answerFor(question: string): Answer {
  return ANSWERS.find(({ when }) => when.test(question))?.answer ?? FALLBACK
}
