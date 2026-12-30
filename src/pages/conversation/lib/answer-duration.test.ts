import { describe, expect, it } from 'vitest'

import { formatSeconds, responseSeconds } from './answer-duration'

type Row = { role: 'user' | 'assistant'; createdAt: string }

const user = (createdAt: string): Row => ({ role: 'user', createdAt })
const assistant = (createdAt: string): Row => ({ role: 'assistant', createdAt })

describe('responseSeconds', () => {
  it('답의 시각에서 바로 앞 질문의 시각을 뺀 초다', () => {
    const rows = [user('2026-12-19T10:00:00+09:00'), assistant('2026-12-19T10:00:14+09:00')]

    expect(responseSeconds(rows, 1)).toBe(14)
  })

  it('되묻기 다음의 질문과 답처럼 여러 번 오가면 각자 바로 앞 질문과 잰다', () => {
    const rows = [
      user('2026-12-19T10:00:00+09:00'),
      assistant('2026-12-19T10:00:05+09:00'),
      user('2026-12-19T10:01:00+09:00'),
      assistant('2026-12-19T10:02:05+09:00'),
    ]

    expect(responseSeconds(rows, 1)).toBe(5)
    expect(responseSeconds(rows, 3)).toBe(65)
  })

  it('시간대가 달라도 같은 순간이면 같게 잰다', () => {
    const rows = [user('2026-12-19T01:00:00Z'), assistant('2026-12-19T10:00:03+09:00')]

    expect(responseSeconds(rows, 1)).toBe(3)
  })

  it('질문이면 null이다', () => {
    const rows = [user('2026-12-19T10:00:00+09:00')]

    expect(responseSeconds(rows, 0)).toBeNull()
  })

  it('앞 질문을 아직 받지 않았으면(이전 페이지) null이다', () => {
    const rows = [assistant('2026-12-19T10:00:05+09:00'), user('2026-12-19T10:01:00+09:00')]

    expect(responseSeconds(rows, 0)).toBeNull()
  })

  it('시각이 거꾸로이거나 읽을 수 없으면 null이다', () => {
    expect(
      responseSeconds(
        [user('2026-12-19T10:00:05+09:00'), assistant('2026-12-19T10:00:00+09:00')],
        1,
      ),
    ).toBeNull()
    expect(responseSeconds([user('어제'), assistant('2026-12-19T10:00:00+09:00')], 1)).toBeNull()
  })
})

describe('formatSeconds', () => {
  it('1분 아래는 초, 넘으면 분과 초다', () => {
    expect(formatSeconds(14)).toBe('14초')
    expect(formatSeconds(59)).toBe('59초')
    expect(formatSeconds(60)).toBe('1분')
    expect(formatSeconds(65)).toBe('1분 5초')
    expect(formatSeconds(3600 + 7)).toBe('60분 7초')
  })

  it('0초는 "1초 미만"이다', () => {
    expect(formatSeconds(0)).toBe('1초 미만')
  })
})
