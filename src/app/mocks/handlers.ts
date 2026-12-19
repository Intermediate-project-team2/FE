// 개발용 목 API (MSW). BE 계약(team2-rfp-insight docs/API.md, Draft v4 `2811205`)을 흉내 낸다.
// 켜는 법과 시나리오: docs/architecture.md 3장 "목 API".
import { delay, http, HttpResponse } from 'msw'

import type { MessageDto } from '@/entities/conversation'

import { answerFor, STATUS_STEPS } from './answers'
import {
  appendMessage,
  busyConversations,
  createConversation,
  findMessages,
  findPendingRun,
  finishPendingRun,
  listConversations,
  startPendingRun,
  unansweredQuestion,
} from './conversations'
import { DOCUMENT_METADATA, DOCUMENT_SUMMARY } from './documents'
import { samplePdf } from './sample-pdf'
import { currentConsultant, endSession, MOCK_ACCOUNT, startSession } from './session'

const API = '/api'

/** 계약 v2 6번: 질문은 1~4,000자 (Case 19). FE는 이 숫자를 모른다. BE 문구를 그대로 보인다 */
const MAX_QUESTION_LENGTH = 4000

/**
 * 목 응답 시나리오. 브라우저 콘솔에서 localStorage.setItem('team2-mock', 'empty') 처럼 바꾸고 새로고침한다.
 * - empty: 대화 기록이 비었다
 * - error: 대화 기록·메시지 조회가 500
 * - ask-error: 대화 만들기가 500
 * - busy: 메시지 보내기가 409 CONVERSATION_BUSY
 * - agent-fail: 스트림 도중 event: error (AGENT_FAILED). 질문만 남는다 (계약 9번 Case 4)
 * - answering: 스트림이 accepted 뒤 바로 끊긴다. run은 뒤에서 이어져 잠시 뒤(진행 문구 수 × 간격) 답이 저장된다.
 *   그동안 9번은 is_answering: true. 새로고침해도 이어진다 (답변 중 새로고침)
 */
const SCENARIOS = ['empty', 'error', 'ask-error', 'busy', 'agent-fail', 'answering']
type Scenario = 'normal' | (typeof SCENARIOS)[number]

function scenario(): Scenario {
  try {
    const value = localStorage.getItem('team2-mock')
    if (value && SCENARIOS.includes(value)) return value
  } catch {
    // 저장소를 못 쓰면 기본 시나리오
  }
  return 'normal'
}

/** SSE 이벤트 사이 간격(ms). 통합 테스트는 localStorage 'team2-mock-delay'를 0으로 둔다 */
function stepDelay() {
  try {
    const raw = localStorage.getItem('team2-mock-delay')
    if (raw !== null && Number.isFinite(Number(raw))) return Number(raw)
  } catch {
    // 기본값
  }
  return 400
}

const error = (status: number, code: string, message: string) =>
  HttpResponse.json({ code, message }, { status })

const serverError = () =>
  error(500, 'INTERNAL_ERROR', '서버에 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.')

const notFound = () => error(404, 'NOT_FOUND', '대화를 찾을 수 없습니다.')

const documentNotFound = () => error(404, 'NOT_FOUND', '공고를 찾을 수 없습니다.')

/** `data`는 한 줄 JSON (계약 v2 형식 표) */
const sse = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`

/** run: 진행 문구를 보내고 답을 저장한다. 끝나면(실패해도) 잠금을 푼다 */
async function runAgent(
  conversationId: string,
  question: string,
  s: Scenario,
  send: (event: string, data: unknown) => void,
) {
  const wait = stepDelay()
  try {
    const steps = s === 'agent-fail' ? STATUS_STEPS.slice(0, 2) : STATUS_STEPS
    for (const status of steps) {
      await delay(wait)
      send('status', status)
    }
    await delay(wait)
    if (s === 'agent-fail') {
      send('error', {
        code: 'AGENT_FAILED',
        message: '답변을 만들지 못했습니다. 다시 시도해 주세요.',
      })
      return
    }
    send('result', appendMessage(conversationId, { role: 'assistant', ...answerFor(question) }))
  } finally {
    busyConversations.delete(conversationId)
  }
}

/**
 * answering 시나리오의 run이 끝날 때가 됐으면 답을 저장한다. 아직 도는 중이면 true.
 * 목은 뒤에서 돌 수 없어서(새로고침하면 사라짐) 조회할 때 시각을 보고 끝낸다.
 */
function settlePendingRun(conversationId: string) {
  const run = findPendingRun(conversationId)
  if (!run) return false
  if (Date.now() < run.readyAt) return true
  appendMessage(conversationId, { role: 'assistant', ...answerFor(run.question) })
  finishPendingRun(conversationId)
  return false
}

const isAnswering = (conversationId: string) =>
  settlePendingRun(conversationId) || busyConversations.has(conversationId)

/** 계약 v2 6번: accepted 한 번 → status 여러 번 → result 또는 error 한 번 */
function answerStream(
  conversationId: string,
  question: string,
  userMessage: MessageDto,
  s: Scenario,
) {
  const encoder = new TextEncoder()
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) =>
        controller.enqueue(encoder.encode(sse(event, data)))
      send('accepted', userMessage)
      if (s === 'answering') {
        // 연결이 끊긴 것처럼 닫는다. run은 뒤에서 이어진다 (새로고침해도 이어지게 저장소에 남긴다).
        // 잠금도 저장소의 run이 대신한다(isAnswering).
        startPendingRun(conversationId, question, stepDelay() * (STATUS_STEPS.length + 1))
        busyConversations.delete(conversationId)
        controller.close()
        return
      }
      await runAgent(conversationId, question, s, send)
      controller.close()
    },
  })
}

export const handlers = [
  http.get(`${API}/health`, () => HttpResponse.json({ status: 'ok' })),

  // 계약 v4: /health·/auth/login 밖은 로그인해야 한다. 로그인했으면 아무것도 돌려주지 않아 다음 핸들러로 넘긴다 (phase 11)
  http.all(`${API}/*`, ({ request }) => {
    if (new URL(request.url).pathname === `${API}/auth/login`) return
    if (!currentConsultant()) return error(401, 'NOT_AUTHENTICATED', '로그인이 필요합니다.')
  }),

  // 2. 로그인. 목 계정 하나(consultant1@example.com / demo-password)
  http.post(`${API}/auth/login`, async ({ request }) => {
    await delay(300)
    const body = (await request.json().catch(() => null)) as {
      email?: unknown
      password?: unknown
    } | null
    const email = typeof body?.email === 'string' ? body.email.trim() : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!email || !password)
      return error(422, 'INVALID_INPUT', '이메일과 비밀번호를 입력해 주세요.')
    if (email !== MOCK_ACCOUNT.email || password !== MOCK_ACCOUNT.password) {
      return error(401, 'INVALID_CREDENTIALS', '이메일 또는 비밀번호가 올바르지 않습니다.')
    }
    startSession()
    return HttpResponse.json(MOCK_ACCOUNT.consultant)
  }),

  // 3. 로그아웃 (본문 없는 204)
  http.post(`${API}/auth/logout`, async () => {
    await delay(150)
    endSession()
    return new HttpResponse(null, { status: 204 })
  }),

  // 4. 로그인한 계정 (로그인하지 않았으면 위 핸들러가 401)
  http.get(`${API}/auth/me`, () => HttpResponse.json(currentConsultant())),

  // 7. 공고 원문 PDF (phase 08). 견본 답의 공고(R023 같은 R+숫자 3자리)만 있고 나머지는 404
  http.get(`${API}/documents/:docId/raw`, async ({ params }) => {
    await delay(300)
    const docId = String(params.docId)
    if (!/^R\d{3}$/.test(docId)) return error(404, 'NOT_FOUND', '문서를 찾을 수 없습니다.')
    return new HttpResponse(samplePdf(docId), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline' },
    })
  }),

  // 10. 공고 기본 정보 (phase 13). R023·R031·R047 밖은 404
  http.get(`${API}/documents/:docId/metadata`, async ({ params }) => {
    await delay(200)
    const metadata = DOCUMENT_METADATA[String(params.docId)]
    if (!metadata) return documentNotFound()
    return HttpResponse.json(metadata)
  }),

  // 11. 공고 요약 (phase 13). 공고가 있는데 요약이 없으면 SUMMARY_NOT_FOUND (R031·R047)
  http.get(`${API}/documents/:docId/summary`, async ({ params }) => {
    await delay(400)
    const docId = String(params.docId)
    if (!DOCUMENT_METADATA[docId]) return documentNotFound()
    const summary = DOCUMENT_SUMMARY[docId]
    if (!summary) return error(404, 'SUMMARY_NOT_FOUND', '아직 요약이 준비되지 않았습니다.')
    return HttpResponse.json(summary)
  }),

  // 8. 대화 목록
  http.get(`${API}/conversations`, async () => {
    await delay(300)
    const s = scenario()
    if (s === 'error') return serverError()
    return HttpResponse.json({ conversations: s === 'empty' ? [] : listConversations() })
  }),

  // 5. 대화 만들기
  http.post(`${API}/conversations`, async () => {
    await delay(300)
    if (scenario() === 'ask-error') return serverError()
    return HttpResponse.json({ conversation_id: createConversation() }, { status: 201 })
  }),

  // 9. 지난 메시지 (최신 페이지부터, 페이지 안은 오래된 순). is_answering은 run이 도는 중인지
  http.get(`${API}/conversations/:conversationId/messages`, async ({ params, request }) => {
    await delay(300)
    if (scenario() === 'error') return serverError()
    const conversationId = String(params.conversationId)
    const answering = isAnswering(conversationId)
    const messages = findMessages(conversationId)
    if (!messages) return notFound()

    const url = new URL(request.url)
    const limit = Number(url.searchParams.get('limit') ?? 20)
    const before = url.searchParams.get('before')
    const end = before ? messages.findIndex((m) => m.message_id === before) : messages.length
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || end === -1) {
      return error(422, 'INVALID_INPUT', '요청 값이 올바르지 않습니다.')
    }
    const start = Math.max(0, end - limit)
    return HttpResponse.json({
      messages: messages.slice(start, end),
      has_more: start > 0,
      is_answering: answering,
    })
  }),

  // 6. 질문 보내기 (SSE)
  http.post(`${API}/conversations/:conversationId/messages`, async ({ params, request }) => {
    const conversationId = String(params.conversationId)
    const s = scenario()
    if (!findMessages(conversationId)) return notFound()
    if (s === 'busy' || isAnswering(conversationId)) {
      return error(
        409,
        'CONVERSATION_BUSY',
        '앞 질문에 답변하는 중입니다. 답변이 끝난 뒤 다시 보내 주세요.',
      )
    }
    const body = (await request.json().catch(() => null)) as { content?: unknown } | null
    const content = typeof body?.content === 'string' ? body.content.trim() : ''
    if (!content) return error(422, 'INVALID_INPUT', '질문을 입력해 주세요.')
    if (content.length > MAX_QUESTION_LENGTH) {
      return error(422, 'INVALID_INPUT', '질문은 4,000자까지 보낼 수 있습니다.')
    }

    busyConversations.add(conversationId)
    // 재시도: 마지막이 답 없는 같은 질문이면 새로 저장하지 않고 그 질문으로 다시 실행한다 (계약 v2)
    const userMessage =
      unansweredQuestion(conversationId, content) ??
      appendMessage(conversationId, {
        role: 'user',
        type: null,
        content,
        citations: [],
        options: [],
      })
    return new HttpResponse(answerStream(conversationId, content, userMessage, s), {
      headers: { 'Content-Type': 'text/event-stream' },
    })
  }),
]
