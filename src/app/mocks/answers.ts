// 목 답변. BE 계약(docs/API.md 6번, Draft v6·PR #23)의 예시를 질문 낱말로 골라 돌려준다. Case 번호는 계약 문서의 번호다.
// phase 07(답변 렌더링)의 견본도 된다: 목록·번호 목록·표·인용·clarification(선택지 있음·없음)·abstain이 다 있다.
// 질문이 BE PR #23의 실제 답변 질문과 글자까지 같으면 그 답을 먼저 준다(agent-replies.ts, phase 18).
import type { MessageDto } from '@/entities/conversation'

import { agentReplyFor } from './agent-replies'

type Answer = Omit<MessageDto, 'message_id' | 'created_at' | 'role'>

/** 공고 출처는 고객사 키가 null이다 (BE #48) */
const NOT_CLIENT = { client_id: null, field: null }
const R923 = { doc_id: 'R923', title: '스마트 가로등 통합관제', ...NOT_CLIENT }
const R931 = { doc_id: 'R931', title: '스마트 가로등 유지보수', ...NOT_CLIENT }
/** metadata에서 온 근거는 DB의 쪽과 원문을 그대로 쓴다 (BE PR #23) */
const R923_BUDGET = { ...R923, page: 12, quote: '사업예산: 350,000,000원 (VAT 포함)' }
const R931_BUDGET = { ...R931, page: 8, quote: '사업예산: 480,000,000원 (VAT 포함)' }
const R923_DEADLINE = { ...R923, page: 3, quote: '제출마감: 2027년 1월 5일 17시' }
const R931_DEADLINE = { ...R931, page: 4, quote: '제출마감: 2027년 1월 7일 15시' }

/** 고객사 프로필 출처 (BE #48 계약 Case 7-1). doc_id·page가 null이고 quote는 프로필의 그 행이다 */
const GARAM = { doc_id: null, title: '가람웨어', page: null, client_id: 'C001' }
const GARAM_PROJECT = {
  ...GARAM,
  field: 'projects',
  quote:
    '실적: 그룹웨어 구축, 분류: 그룹웨어, 계약 금액(원): 420,000,000, 지분율(%): 100, 완료일: 2023-06-30, 하도급: 아니오',
}
const GARAM_PROFILE = {
  ...GARAM,
  field: 'clients',
  quote:
    '고객사 번호: C001, 고객사: 가람웨어, 주력 사업: 업무시스템 SI, 기업 규모: 중기업, 본점 소재지: 서울, 상호출자제한기업집단 소속: 아니오, 부정당 제재 종료일: 제재 없음, 선호 분야: 행정·업무지원, 연구·과학, 선호 최소 예산(원): 100,000,000',
}

const ANALYZE = { step: 'analyze', message: '질문을 분석하는 중입니다' }

/**
 * 진행 문구 (계약 6번 step 7종). 순서는 정해져 있지 않고 같은 step이 다시 온다.
 * BE PR #23의 실제 흐름처럼 도구를 부를 때마다 `analyze`가 다시 온다(TC-AGT-01). `verify`는 BE 6단계부터라 보내지 않는다.
 * 고객사 도구의 `client`(BE #48)도 보인다.
 */
export const STATUS_STEPS = [
  ANALYZE,
  { step: 'find', message: '공고를 찾는 중입니다' },
  ANALYZE,
  { step: 'client', message: '고객사 정보를 확인하는 중입니다' },
  ANALYZE,
  { step: 'search', message: '공고 본문을 검색하는 중입니다' },
  ANALYZE,
  { step: 'answer', message: '답변을 작성하는 중입니다' },
]

const ANSWERS: { when: RegExp; answer: Answer }[] = [
  {
    // Case 7-1: 고객사 프로필을 본 답변 (BE #48). 고객사 출처와 공고 출처가 섞인다. "예산"보다 먼저 본다
    when: /고객사|가람웨어/,
    answer: {
      type: 'answer',
      content:
        '가람웨어의 그룹웨어 구축 실적은 4억 2천만 원 1건이고, 5억 원 이상인 실적은 없습니다. [1]\n\n' +
        '참고로 스마트 가로등 통합관제 공고의 예산은 3억 5천만 원입니다. [2] 가람웨어는 서울에 있는 중기업입니다. [3]',
      citations: [
        { number: 1, ...GARAM_PROJECT },
        { number: 2, ...R923_BUDGET },
        { number: 3, ...GARAM_PROFILE },
      ],
      options: [],
    },
  },
  {
    // Case 5: 조건에 맞는 공고 목록 (번호 목록). "…마감하는 … 보여줘"라 마감(Case 9)보다 먼저 본다.
    // 계약과 같은 질문은 실제 답변(TC-AGT-04)이 먼저 나온다
    when: /보여줘/,
    answer: {
      type: 'answer',
      content:
        '조건에 맞는 공고는 2건입니다.\n\n1. 스마트 가로등 통합관제 (1월 5일 마감) [1]\n2. 스마트 가로등 유지보수 (1월 7일 마감) [2]',
      citations: [
        { number: 1, ...R923_DEADLINE },
        { number: 2, ...R931_DEADLINE },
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
        { number: 1, ...R923_BUDGET },
        { number: 2, ...R931_BUDGET },
      ],
      options: [],
    },
  },
  {
    // Case 3: metadata 기반 답변
    when: /예산/,
    answer: {
      type: 'answer',
      content: '예산은 3억 5천만 원입니다. [1]',
      citations: [{ number: 1, ...R923_BUDGET }],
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
          ...R923,
          page: 31,
          quote: '개인정보는 안전한 알고리즘으로 암호화하여 저장하여야 한다.',
        },
        { number: 2, ...R923, page: 32, quote: '관리자 계정은 2단계 인증을 적용하여야 한다.' },
      ],
      options: [],
    },
  },
  {
    // Case 7: 계산이 들어간 답변. clarification(Case 9)의 선택지 "R923: …"를 그대로 보냈을 때
    when: /^R9\d\d:/,
    answer: {
      type: 'answer',
      content: '제출 마감은 2027년 1월 5일 17시이고, 오늘부터 17일 남았습니다. [1]',
      citations: [{ number: 1, ...R923_DEADLINE }],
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
      options: ['R923: 스마트 가로등 통합관제', 'R931: 스마트 가로등 유지보수'],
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
    '목 API의 견본 답변입니다. 예산, 보안, 비교, 보여줘, 마감, 요약, 낙찰, 고객사 같은 낱말로 물어보면 계약 문서의 예시 답이 나옵니다.',
  citations: [],
  options: [],
}

export function answerFor(question: string): Answer {
  return (
    agentReplyFor(question) ?? ANSWERS.find(({ when }) => when.test(question))?.answer ?? FALLBACK
  )
}
