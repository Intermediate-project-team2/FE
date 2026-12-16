// 개발용 목 API (MSW). BE 없이 화면을 만들 때 쓴다. 켜는 법과 시나리오: docs/architecture.md 3장 "목 API".
// 응답 형식은 FE가 정한 가정이다 (docs/phases/03-app-shell.md "API"). BE와 합의하면 맞춰 바꾼다.
import { delay, http, HttpResponse } from 'msw'

import type { CreateThreadResponse, ThreadListResponse } from '@/entities/thread'

import { addThread, findThread, listThreads } from './threads'

const API = '/api'
const MAX_QUESTION_LENGTH = 1000

/**
 * 목 응답 시나리오. 브라우저 콘솔에서 localStorage.setItem('team2-mock', 'empty') 처럼 바꾸고 새로고침한다.
 * - empty: 대화 기록이 비었다
 * - error: 대화 기록·대화 조회가 500
 * - ask-error: 질문 보내기(새 대화)가 500
 */
type Scenario = 'normal' | 'empty' | 'error' | 'ask-error'

function scenario(): Scenario {
  try {
    const value = localStorage.getItem('team2-mock')
    if (value === 'empty' || value === 'error' || value === 'ask-error') return value
  } catch {
    // 저장소를 못 쓰면 기본 시나리오
  }
  return 'normal'
}

const error = (status: number, code: string, message: string) =>
  HttpResponse.json({ code, message }, { status })

const serverError = () => error(500, 'INTERNAL_ERROR', '잠시 뒤 다시 시도해 주세요.')

export const handlers = [
  http.get(`${API}/health`, () => HttpResponse.json({ status: 'ok' })),

  http.get(`${API}/threads`, async () => {
    await delay(300)
    const s = scenario()
    if (s === 'error') return serverError()
    const threads = s === 'empty' ? [] : listThreads()
    return HttpResponse.json<ThreadListResponse>({
      threads: threads.map(({ id, title, updated_at }) => ({ id, title, updated_at })),
    })
  }),

  http.post(`${API}/threads`, async ({ request }) => {
    await delay(500)
    if (scenario() === 'ask-error') return serverError()
    const body = (await request.json().catch(() => null)) as { question?: unknown } | null
    const question = typeof body?.question === 'string' ? body.question.trim() : ''
    if (!question || question.length > MAX_QUESTION_LENGTH) {
      return error(
        400,
        'INVALID_QUESTION',
        `질문은 1자 이상 ${MAX_QUESTION_LENGTH}자 이하로 입력해 주세요.`,
      )
    }
    const thread = addThread(question)
    return HttpResponse.json<CreateThreadResponse>(
      { id: thread.id, title: thread.title },
      { status: 201 },
    )
  }),

  http.get(`${API}/threads/:threadId`, async ({ params }) => {
    await delay(300)
    if (scenario() === 'error') return serverError()
    const thread = findThread(String(params.threadId))
    if (!thread) return error(404, 'NOT_FOUND', '요청한 대상을 찾을 수 없습니다.')
    return HttpResponse.json(thread)
  }),
]
