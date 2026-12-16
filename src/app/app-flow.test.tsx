// 앱 흐름 통합 테스트 (phase 03·04·05 완료 기준): 실제 라우터와 목 API(MSW node)로 화면을 끝까지 돌린다.
// 목은 app 레이어에만 있어서 이 테스트도 app에 둔다.
import { cleanup, configure, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { handlers } from './mocks/handlers'

const server = setupServer(...handlers)

// 목 응답 지연(300ms)과 500 응답의 재시도 1회(약 1초)를 기다린다. SSE 간격은 beforeEach에서 0으로 줄인다.
configure({ asyncUtilTimeout: 5000 })

/** 라우터와 쿼리 캐시는 모듈에 하나씩이라, 테스트마다 새로 불러와 앞 테스트의 주소·캐시를 남기지 않는다. */
async function renderApp() {
  vi.resetModules()
  const { App } = await import('./App')
  render(<App />)
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('team2-mock-delay', '0')
  window.history.replaceState(null, '', '/')
  // jsdom에 없는 브라우저 API: ThemeProvider가 시스템 테마를 읽는다.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
})
afterEach(() => server.resetHandlers())

const history = () => screen.getByRole('navigation', { name: '최근' })

/** 대화 화면의 내 질문 말풍선들 (phase 04 리뷰 뒤 변경: 질문은 제목이 아니라 말풍선) */
const userBubbles = () => Array.from(document.querySelectorAll('[data-message-role="user"]'))

describe('첫 화면에서 질문하기', () => {
  it('Enter로 보내면 새 대화 화면으로 가고, 사이드바 기록 맨 위에 선택 상태로 생긴다', async () => {
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '  하자 보수 기간은?  {Enter}')

    expect(
      await screen.findByRole('heading', { level: 1, name: '하자 보수 기간은?' }),
    ).toBeInTheDocument()
    expect(window.location.pathname).toMatch(/^\/conversations\/.+/)
    expect(userBubbles()).toHaveLength(1)
    expect(userBubbles()[0]).toHaveTextContent('내 질문: 하자 보수 기간은?')

    expect(await screen.findByText(/목 API의 견본 답변입니다/)).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryByRole('status')).not.toBeInTheDocument()

    const current = await within(history()).findByRole('link', { name: '하자 보수 기간은?' })
    expect(current).toHaveAttribute('aria-current', 'page')
    const links = within(history()).getAllByRole('link')
    expect(links[0]).toBe(current)
  })

  it('긴 질문(1001자)도 보낼 수 있다 (phase 05)', async () => {
    const user = userEvent.setup()
    await renderApp()

    const long = '가'.repeat(1001)
    await user.click(await screen.findByLabelText('질문'))
    await user.paste(long)
    await user.keyboard('{Enter}')

    // 보이지 않는 h1은 대화 제목(앞 30자), 말풍선은 질문 전체
    expect(
      await screen.findByRole('heading', { level: 1, name: `${'가'.repeat(30)}…` }),
    ).toBeInTheDocument()
    expect(userBubbles()[0]).toHaveTextContent(long)
    expect(window.location.pathname).toMatch(/^\/conversations\/.+/)
    // 긴 질문 말풍선은 6줄로 자르고 펼칠 수 있다. 탭 제목은 30자로 줄인다 (phase 05 리뷰 → 04)
    const toggle = screen.getByRole('button', { name: '질문 전체 보기' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    // 펼치기 버튼은 그 질문의 말풍선 안에 있다 (리뷰 04 뒤 사용자 의견)
    expect(userBubbles()[0]!.contains(toggle)).toBe(true)
    await user.click(toggle)
    expect(screen.getByRole('button', { name: '질문 접기' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(document.title).toBe(`${'가'.repeat(30)}… · team2`)
  })

  it('Enter를 연타해도 대화는 하나만 만들어진다 (리뷰 03)', async () => {
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '입찰 참가 자격은?{Enter}{Enter}{Enter}')
    await screen.findByRole('heading', { level: 1, name: '입찰 참가 자격은?' })

    await screen.findByText(/목 API의 견본 답변입니다/)
    const saved = JSON.parse(localStorage.getItem('team2-mock-conversations') ?? '[]') as {
      messages: { content: string }[]
    }[]
    const asked = saved.flatMap((c) => c.messages).filter((m) => m.content === '입찰 참가 자격은?')
    expect(asked).toHaveLength(1)
  })

  it('Shift+Enter는 줄을 바꾸고 보내지 않는다. 빈 질문은 보내지 않는다', async () => {
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '{Enter}')
    await user.type(input, '첫 줄{Shift>}{Enter}{/Shift}둘째 줄')

    expect(input).toHaveValue('첫 줄\n둘째 줄')
    expect(window.location.pathname).toBe('/')
    expect(screen.getByRole('button', { name: '질문 보내기' })).toHaveAttribute(
      'aria-disabled',
      'false',
    )
  })

  it('예시 질문을 누르면 그 질문으로 새 대화를 시작한다', async () => {
    const user = userEvent.setup()
    await renderApp()

    await user.click(await screen.findByRole('button', { name: '사업 예산과 계약 기간을 알려 줘' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: '사업 예산과 계약 기간을 알려 줘' }),
    ).toBeInTheDocument()
  })
})

describe('답 받기와 후속 질문 (phase 04)', () => {
  it('보내는 동안 진행 문구가 바뀌고, 끝나면 답이 보인다', async () => {
    localStorage.setItem('team2-mock-delay', '150')
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')

    const main = screen.getByRole('main')
    expect(await within(main).findByRole('status')).toHaveTextContent(/중입니다/)
    expect(await screen.findByText('예산은 3억 5천만 원입니다. [1]')).toBeInTheDocument()
    expect(within(main).queryByRole('status')).not.toBeInTheDocument()
  })

  it('후속 질문은 같은 대화에 말풍선으로 붙고, 질문은 제목 태그가 아니다', async () => {
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')
    await screen.findByText('예산은 3억 5천만 원입니다. [1]')
    const path = window.location.pathname

    await user.type(screen.getByLabelText('질문'), '그 사업 보안 요구사항 정리해줘{Enter}')

    expect(await screen.findByText(/보안 요구사항은 다음과 같습니다/)).toBeInTheDocument()
    expect(userBubbles().map((bubble) => bubble.textContent)).toEqual([
      '내 질문: 스마트 가로등 사업 예산 얼마야?',
      '내 질문: 그 사업 보안 요구사항 정리해줘',
    ])
    expect(window.location.pathname).toBe(path)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0)
  })

  it('보내는 중에 다른 대화로 가면, 그 대화의 질문창은 앞 대화의 보내는 상태를 물려받지 않는다 (리뷰 04)', async () => {
    // 견본 대화(B)를 먼저 열어 캐시에 둔다. 다시 올 때 불러오기 없이 바로 그려진다.
    window.history.replaceState(null, '', '/conversations/c_seed_budget')
    const user = userEvent.setup()
    await renderApp()
    await screen.findByText('예산은 3억 5천만 원입니다. [1]')
    await user.click(screen.getAllByRole('link', { name: '새 질문' })[0]!)

    await user.type(await screen.findByLabelText('질문'), '하자 보수 기간은?{Enter}')
    await screen.findByText(/목 API의 견본 답변입니다/)

    localStorage.setItem('team2-mock-delay', '300')
    await user.type(screen.getByLabelText('질문'), '그 사업 보안 요구사항 정리해줘{Enter}')
    const main = screen.getByRole('main')
    await within(main).findByRole('status')

    await user.click(
      within(history()).getByRole('link', { name: '스마트 가로등 사업 예산 얼마야?' }),
    )
    await vi.waitFor(() => expect(window.location.pathname).toBe('/conversations/c_seed_budget'))

    await vi.waitFor(() =>
      expect(within(main).queryByText('대화를 불러오는 중')).not.toBeInTheDocument(),
    )
    expect(within(main).queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByLabelText('질문')).toHaveValue('')
    await user.type(screen.getByLabelText('질문'), '마감은?')
    expect(screen.getByRole('button', { name: '질문 보내기' })).toHaveAttribute(
      'aria-disabled',
      'false',
    )
  })

  it('clarification의 선택지가 보이고, 선택지를 그대로 보내면 답이 온다', async () => {
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '가로등 사업 마감 언제야?{Enter}')
    expect(await screen.findByText('어느 공고를 말씀하시는 건가요?')).toBeInTheDocument()
    expect(screen.getByText('R023: 스마트 가로등 통합관제')).toBeInTheDocument()

    await user.type(screen.getByLabelText('질문'), 'R023: 스마트 가로등 통합관제{Enter}')
    expect(await screen.findByText(/제출 마감은 2027년 1월 5일/)).toBeInTheDocument()
  })
})

describe('시나리오', () => {
  it('agent-fail: 답을 만들지 못하면 BE 문구와 다시 묻기를 보이고, 다시 물으면 답이 온다', async () => {
    localStorage.setItem('team2-mock', 'agent-fail')
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('답변을 만들지 못했습니다. 다시 시도해 주세요.')
    localStorage.removeItem('team2-mock')
    await user.click(within(alert).getByRole('button', { name: '다시 묻기' }))

    expect(await screen.findByText('예산은 3억 5천만 원입니다. [1]')).toBeInTheDocument()
    // 계약 v2: 같은 질문으로 다시 보내면 새로 저장하지 않는다. 말풍선은 하나다
    expect(userBubbles()).toHaveLength(1)
  })

  it('답 없이 끝난 질문은 새로고침 뒤 문구 없이 재시도 버튼만 보이고, 누르면 답이 온다', async () => {
    localStorage.setItem('team2-mock', 'agent-fail')
    const user = userEvent.setup()
    await renderApp()
    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')
    await screen.findByRole('alert')

    // 새로고침: 앱을 다시 띄운다. 주소와 목 저장소는 그대로다
    localStorage.removeItem('team2-mock')
    cleanup()
    await renderApp()

    const retry = await screen.findByRole('button', { name: '다시 묻기' })
    const main = screen.getByRole('main')
    expect(within(main).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(main).queryByText(/답을 받지 못한/)).not.toBeInTheDocument()
    await user.click(retry)

    expect(await screen.findByText('예산은 3억 5천만 원입니다. [1]')).toBeInTheDocument()
    expect(userBubbles()).toHaveLength(1)
    expect(screen.queryByRole('button', { name: '다시 묻기' })).not.toBeInTheDocument()
  })

  it('answering: 스트림이 끊겨도 답변 중이면 표시하고 질문창을 막는다. 새로고침해도 이어지고, 답이 저장되면 보여 준다', async () => {
    localStorage.setItem('team2-mock', 'answering')
    // run(진행 문구 5개 + 1 × 300ms = 1.8초)이 메시지 조회(300ms)보다 길어야 답변 중을 본다
    localStorage.setItem('team2-mock-delay', '300')
    const user = userEvent.setup()
    await renderApp()

    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')
    expect(await within(screen.getByRole('main')).findByRole('status')).toHaveTextContent(
      '답변을 만드는 중입니다',
    )

    // 새로고침: 앱을 다시 띄운다. 주소와 목 저장소는 그대로다
    cleanup()
    await renderApp()

    // 처음에는 "대화를 불러오는 중" status가 먼저 보인다
    const main = await screen.findByRole('main')
    expect(await within(main).findByText('답변을 만드는 중입니다')).toHaveAttribute(
      'role',
      'status',
    )
    // 질문을 써도 보낼 수 없다 (빈 입력이면 원래 막혀 있으므로 글자를 넣고 본다)
    await user.type(screen.getByLabelText('질문'), '유지보수 조건은?')
    expect(screen.getByRole('button', { name: '질문 보내기' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(screen.queryByRole('button', { name: '다시 묻기' })).not.toBeInTheDocument()

    expect(
      await screen.findByText('예산은 3억 5천만 원입니다. [1]', undefined, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(within(main).queryByRole('status')).not.toBeInTheDocument()
    expect(within(main).queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '질문 보내기' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(userBubbles()).toHaveLength(1)
  }, 15000)

  it('답변 중 다시 받기가 실패해도 보던 대화를 그대로 두고, 다음 다시 받기에서 답을 보여 준다 (리뷰 06)', async () => {
    localStorage.setItem('team2-mock', 'answering')
    localStorage.setItem('team2-mock-delay', '300')
    const user = userEvent.setup()
    await renderApp()
    await user.type(await screen.findByLabelText('질문'), '스마트 가로등 사업 예산 얼마야?{Enter}')
    await within(screen.getByRole('main')).findByText('답변을 만드는 중입니다')

    // 다시 받기가 500으로 실패하게 한다
    let failed = 0
    const onResponse = ({ response }: { response: Response }) => {
      if (response.status === 500) failed += 1
    }
    server.events.on('response:mocked', onResponse)
    localStorage.setItem('team2-mock', 'error')
    // 첫 실패 → 재시도 실패(쿼리가 에러가 됨) → 다음 다시 받기까지 기다린다
    await vi.waitFor(() => expect(failed).toBeGreaterThanOrEqual(3), { timeout: 9000 })

    expect(screen.queryByText('대화를 불러오지 못했습니다')).toBeNull()
    expect(userBubbles()).toHaveLength(1)

    localStorage.removeItem('team2-mock')
    expect(
      await screen.findByText('예산은 3억 5천만 원입니다. [1]', undefined, { timeout: 8000 }),
    ).toBeInTheDocument()
    server.events.removeListener('response:mocked', onResponse)
  }, 25000)

  it('busy: 앞 질문에 답하는 중이면(409) BE 문구를 보이고 질문을 남긴다', async () => {
    localStorage.setItem('team2-mock', 'busy')
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '평가 기준은?{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '질문을 보내지 못했습니다. 앞 질문에 답변하는 중입니다.',
    )
    expect(input).toHaveValue('평가 기준은?')
    expect(window.location.pathname).toBe('/')
  })

  it('ask-error: 보내기에 실패하면 오류 문장을 보이고 질문을 남긴다', async () => {
    localStorage.setItem('team2-mock', 'ask-error')
    const user = userEvent.setup()
    await renderApp()

    const input = await screen.findByLabelText('질문')
    await user.type(input, '평가 기준은?{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent('질문을 보내지 못했습니다')
    expect(input).toHaveValue('평가 기준은?')
    expect(window.location.pathname).toBe('/')
  })

  it('4,000자를 넘기면 BE가 보낸 이유를 보이고 질문을 남긴다 (계약 v2 Case 19)', async () => {
    const user = userEvent.setup()
    await renderApp()

    const long = '가'.repeat(4001)
    const input = await screen.findByLabelText('질문')
    await user.click(input)
    await user.paste(long)
    await user.keyboard('{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '질문을 보내지 못했습니다. 질문은 4,000자까지 보낼 수 있습니다.',
    )
    expect(input).toHaveValue(long)
    expect(window.location.pathname).toBe('/')
  })

  it('empty: 기록이 비었다고 알린다', async () => {
    localStorage.setItem('team2-mock', 'empty')
    await renderApp()

    expect(await within(history()).findByText('아직 질문이 없습니다')).toBeInTheDocument()
  })

  it('error: 기록을 불러오지 못하면 다시 시도할 수 있다', async () => {
    localStorage.setItem('team2-mock', 'error')
    await renderApp()

    expect(
      await within(history()).findByText('대화 기록을 불러오지 못했습니다'),
    ).toBeInTheDocument()
    expect(within(history()).getByRole('button', { name: '다시 시도' })).toBeInTheDocument()
  })

  it('없는 대화는 찾을 수 없다고 알리고 새 질문으로 갈 수 있다', async () => {
    window.history.replaceState(null, '', '/conversations/nope')
    await renderApp()

    expect(await screen.findByText('대화를 찾을 수 없습니다')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: '새 질문' })).toHaveAttribute(
      'href',
      '/',
    )
  })
})
