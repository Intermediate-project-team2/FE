// BE PR #23(에이전트 기본 답변, BACKLOG 5단계) 본문에 실린 실제 답변 9건 (phase 18).
// 실제 LLM(gpt-6-luna)이 가상 공고 4건(R923·R931·R947·R952)으로 답한 것을 질문·답·citation 그대로 옮겼다.
// 질문 글자가 완전히 같을 때만 이 답을 준다(계약 예시 답보다 먼저). 실제 답은 질문마다 달라지므로 화면 모양 확인용이다.
import type { MessageDto } from '@/entities/conversation'

type Reply = Omit<MessageDto, 'message_id' | 'created_at' | 'role'>

/** 공고 출처는 고객사 키가 null이다 (BE #48) */
const NOT_CLIENT = { client_id: null, field: null }
const R923 = { doc_id: 'R923', title: '스마트 가로등 통합관제', ...NOT_CLIENT }
const R931 = { doc_id: 'R931', title: '스마트 가로등 유지보수', ...NOT_CLIENT }

const SECURITY_QUOTES = [
  {
    number: 1,
    ...R923,
    page: 31,
    quote: '개인정보는 안전한 알고리즘으로 암호화하여 저장하여야 한다.',
  },
  { number: 2, ...R923, page: 32, quote: '관리자 계정은 2단계 인증을 적용하여야 한다.' },
]
const R923_BUDGET = { ...R923, page: 12, quote: '사업예산: 350,000,000원 (VAT 포함)' }
const R931_BUDGET = { ...R931, page: 8, quote: '사업예산: 480,000,000원 (VAT 포함)' }
const R923_DEADLINE = { ...R923, page: 3, quote: '제출마감: 2027년 1월 5일 17시' }
const R931_DEADLINE = { ...R931, page: 4, quote: '제출마감: 2027년 1월 7일 15시' }

const answer = (content: string, citations: Reply['citations'] = []): Reply => ({
  type: 'answer',
  content,
  citations,
  options: [],
})

/** 질문 → 답. 주석은 PR #23의 테스트케이스 번호다 */
export const AGENT_REPLIES: Record<string, Reply> = {
  // TC-AGT-01: 본문 검색, 굵게·목록
  '스마트 가로등 통합관제 보안 요구사항 정리해줘': answer(
    '**「스마트 가로등 통합관제」 보안 요구사항**\n' +
      '- **개인정보 암호화:** 개인정보를 안전한 알고리즘으로 암호화해 저장해야 합니다.[1]\n' +
      '- **관리자 인증:** 관리자 계정에 2단계 인증을 적용해야 합니다.[2]\n\n' +
      '확인된 공고 본문에서 명시된 보안 요구사항은 위 두 가지입니다.',
    SECURITY_QUOTES,
  ),
  // TC-AGT-02: metadata 값(계약 Case 3)
  '스마트 가로등 통합관제 예산 얼마야?': answer(
    '**스마트 가로등 통합관제** 사업예산은 **3억 5천만 원**이며, 부가가치세 포함입니다.[1]',
    [{ number: 1, ...R923_BUDGET }],
  ),
  // TC-AGT-03: 표(오른쪽 정렬 열), 문장 끝의 붙은 [1][2]
  '스마트 가로등 통합관제와 유지보수 예산 비교해줘': answer(
    '| 사업명 | 사업예산 | 계약기간 |\n' +
      '|---|---:|---|\n' +
      '| 스마트 가로등 통합관제 | 3억 5천만 원(VAT 포함) [1] | 계약일로부터 8개월 |\n' +
      '| 스마트 가로등 유지보수 | 4억 8천만 원(VAT 포함) [2] | 계약일로부터 12개월 |\n\n' +
      '유지보수 예산이 통합관제보다 **1억 3천만 원 더 많습니다**. [1][2]',
    [
      { number: 1, ...R923_BUDGET },
      { number: 2, ...R931_BUDGET },
    ],
  ),
  // TC-AGT-04: 조건 검색, 표 칸마다 출처 4개 (계약 Case 5와 같은 질문)
  '1월 10일까지 마감하는 가로등 공고 보여줘': answer(
    '1월 10일까지 마감하는 가로등 공고는 2건입니다.\n\n' +
      '| 사업명 | 발주기관 | 제출 마감 | 사업예산 |\n' +
      '|---|---|---|---|\n' +
      '| 스마트 가로등 통합관제 | 가온시청 | 2027년 1월 5일 17:00 [1] | 3억 5천만 원 [2] |\n' +
      '| 스마트 가로등 유지보수 | 가온시청 | 2027년 1월 7일 15:00 [3] | 4억 8천만 원 [4] |',
    [
      { number: 1, ...R923_DEADLINE },
      { number: 2, ...R923_BUDGET },
      { number: 3, ...R931_DEADLINE },
      { number: 4, ...R931_BUDGET },
    ],
  ),
  // TC-AGT-05: 조건에 맞는 공고 없음, citation 없음 (계약 Case 6)
  '예산 100억 넘는 가로등 공고 있어?': answer(
    '예산이 100억 원을 넘는 가로등 공고는 검색 결과에서 찾지 못했습니다.',
  ),
  // TC-AGT-06: 계산(날짜 차이)
  '스마트 가로등 통합관제 마감까지 며칠 남았어?': answer(
    '스마트 가로등 통합관제(가온시청) 입찰 마감은 2027년 1월 5일 17시이며, 오늘(2026년 12월 21일) 기준 **15일 남았습니다**.[1]',
    [{ number: 1, ...R923_DEADLINE }],
  ),
  // TC-AGT-08: 출처가 필요 없는 답 (계약 Case 8)
  안녕: answer('안녕하세요. 어떤 입찰 공고를 분석해 드릴까요?'),
  // TC-AGT-09 두 번째 질문: 앞 질문의 공고를 이어 받음
  '그 사업 보안 요구사항은?': answer(
    '**스마트 가로등 통합관제** 사업의 보안 요구사항은 다음과 같습니다.\n' +
      '- 개인정보는 안전한 알고리즘으로 암호화해 저장해야 합니다. [1]\n' +
      '- 관리자 계정에는 2단계 인증을 적용해야 합니다. [2]',
    SECURITY_QUOTES,
  ),
  // TC-AGT-11: 나라장터 기준 마감, citation 없음 (계약 Case 3-1)
  '공공도서관 통합예약시스템 마감 언제야?': answer(
    '「공공도서관 통합예약시스템 구축」 입찰 마감은 2027년 1월 20일 오전 10시입니다. 나라장터 기준이며 공고 문서에서는 위치를 찾지 못했습니다.',
  ),
}

export function agentReplyFor(question: string): Reply | undefined {
  return Object.hasOwn(AGENT_REPLIES, question) ? AGENT_REPLIES[question] : undefined
}
